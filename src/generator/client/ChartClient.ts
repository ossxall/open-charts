import { createChart } from "../../core/createChart";
import type { ChartEngine } from "../../core/ChartEngine";
import type {
  ChartEvent,
  MainPane,
  SeriesDefinition,
} from "../../core/types";
import { createIndicatorSeries } from "../../indicator/createIndicatorSeries";
import type {
  CandleSeriesSnapshot,
  ChartDocument,
  CustomLineCommand,
  CustomSeriesSnapshot,
  PrimitiveVisualAnnotation,
  PrimitiveVisualSnapshot,
  SeriesSnapshot,
  ValuePoint,
} from "../core/ChartGenerator";

/** A chart event forwarded by ChartClient, with its source chart ID. */
export interface ChartClientEvent {
  chartId: string;
  event: ChartEvent;
}

/** Listener invoked when any mounted chart emits an event. */
export type ChartClientEventListener = (event: ChartClientEvent) => void;

type CandlePoint = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  color?: string;
};

type EmptyParams = Record<string, never>;
interface VisualState {
  current: PrimitiveVisualSnapshot;
  pointColorsByTime: ReadonlyMap<number, string>;
}

const EMPTY_VISUAL: PrimitiveVisualSnapshot = {
  pointColors: [],
  annotations: [],
};

interface MountedChart {
  host: HTMLElement;
  engine: ChartEngine;
  unsubscribe: () => void;
  structure: string;
  customCommands: Map<string, { current: readonly CustomLineCommand[] }>;
  visuals: Map<string, VisualState>;
}

interface ViewState {
  viewStart: number;
  viewEnd: number;
  barWidth: number;
  dataLength: number;
  priceAuto: boolean;
  priceMin: number;
  priceMax: number;
}

/**
 * Adapts the backend's semantic snapshot to native Open Charts series.
 * The chart engines, crosshairs, scales, gestures, and canvases remain native.
 */
export class ChartClient {
  private readonly charts = new Map<string, MountedChart>();
  private readonly eventListeners = new Set<ChartClientEventListener>();
  private container: HTMLElement | null = null;

  /**
   * Subscribes to events from all charts managed by this client.
   *
   * @returns A function that removes the listener.
   */
  subscribe(listener: ChartClientEventListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  /** Removes a previously registered event listener. */
  unsubscribe(listener: ChartClientEventListener): void {
    this.eventListeners.delete(listener);
  }

  mount(container: HTMLElement, document: ChartDocument): void {
    this.destroy();
    this.container = container;
    this.update(document);
  }

  /** Applies a full backend snapshot without replacing compatible chart engines. */
  update(document: ChartDocument): void {
    if (!this.container) {
      throw new Error("ChartClient must be mounted before applying updates");
    }

    const activeIds = new Set(document.charts.map((chart) => chart.id));
    for (const [id, mounted] of this.charts) {
      if (activeIds.has(id)) continue;
      mounted.unsubscribe();
      mounted.engine.api.destroy();
      mounted.host.remove();
      this.charts.delete(id);
    }

    for (const chartSnapshot of document.charts) {
      const signature = chartStructure(chartSnapshot);
      const current = this.charts.get(chartSnapshot.id);
      if (!current || current.structure !== signature) {
        if (current) {
          current.unsubscribe();
          current.engine.api.destroy();
          current.host.remove();
        }
        this.charts.set(
          chartSnapshot.id,
          this.createMountedChart(chartSnapshot, signature),
        );
        this.container.append(this.charts.get(chartSnapshot.id)!.host);
        continue;
      }

      this.updateMountedChart(current, chartSnapshot);
      this.container.append(current.host);
    }
  }

  destroy(): void {
    for (const mounted of this.charts.values()) {
      mounted.unsubscribe();
      mounted.engine.api.destroy();
    }
    this.charts.clear();
    this.container?.replaceChildren();
    this.container = null;
  }

  private createMountedChart(
    snapshot: ChartDocument["charts"][number],
    structure: string,
  ): MountedChart {
    const host = window.document.createElement("div");
    host.className = "chart-client__chart";
    host.dataset.chartId = snapshot.id;
    this.container!.append(host);

    const engine = createChart(host);
    const unsubscribe = engine.subscribe((event) => {
      this.emit({
        chartId: snapshot.id,
        event,
      });
    });
    engine.api.applyOptions({ legend: snapshot.title, showLegend: true });

    const customCommands = new Map<
      string,
      { current: readonly CustomLineCommand[] }
    >();
    const visuals = new Map<string, VisualState>();
    const instances = snapshot.series.map((series) => ({
      series,
      instance: engine.api.addSeries(
        createDefinition(series, customCommands, visuals),
      ),
    }));
    for (const entry of instances) {
      entry.instance.setData(seriesData(entry.series));
    }
    engine.api.assertSeriesTimeAlignment();

    return { host, engine, unsubscribe, structure, customCommands, visuals };
  }

  private emit(event: ChartClientEvent): void {
    console.log("[ChartClient] Chart event", event);
    for (const listener of this.eventListeners) {
      try {
        listener(event);
      } catch (error) {
        console.error("[ChartClient] Chart event listener failed:", error);
      }
    }
  }

  private updateMountedChart(
    mounted: MountedChart,
    snapshot: ChartDocument["charts"][number],
  ): void {
    const engine = mounted.engine;
    const view = captureViewState(engine);

    engine.api.applyOptions({ legend: snapshot.title });
    for (const series of snapshot.series) {
      const visualState = mounted.visuals.get(series.id);
      if (visualState) {
        setVisualState(visualState, series.visual ?? EMPTY_VISUAL);
      }
      if (series.type === "custom") {
        const commandState = mounted.customCommands.get(series.id);
        if (commandState) commandState.current = series.commands;
      }
      const instance = engine.api.getSeries(series.id);
      if (!instance) {
        throw new Error(`Missing Open Charts series '${series.id}'`);
      }
      instance.setData(seriesData(series));
    }
    engine.api.assertSeriesTimeAlignment();
    restoreViewState(engine, view);
  }
}

function chartStructure(snapshot: ChartDocument["charts"][number]): string {
  return JSON.stringify(
    snapshot.series.map((series) => ({
      id: series.id,
      type: series.type,
      label: series.label,
      color: series.color,
      layer: series.layer,
      ...(series.type === "candles"
        ? { bullColor: series.bullColor, bearColor: series.bearColor }
        : {
            priceTagColor: series.priceTagColor,
            ...(series.type === "custom"
              ? {}
              : {
                  lineWidth: series.lineWidth,
                  baseValue: series.baseValue,
                  negativeColor: series.negativeColor,
                }),
          }),
    })),
  );
}

function captureViewState(engine: ChartEngine): ViewState {
  const primary = engine._series.get(engine._primarySeriesId ?? "");
  return {
    viewStart: engine.viewStart,
    viewEnd: engine.viewEnd,
    barWidth: engine.barWidth,
    dataLength: primary?.data.length ?? 0,
    priceAuto: engine.priceViewport.auto,
    priceMin: engine.priceViewport.min,
    priceMax: engine.priceViewport.max,
  };
}

function restoreViewState(engine: ChartEngine, state: ViewState): void {
  const primary = engine._series.get(engine._primarySeriesId ?? "");
  const nextLength = primary?.data.length ?? 0;
  const wasFollowingLatest = state.viewEnd >= state.dataLength;

  if (wasFollowingLatest) {
    engine.timeScale.scrollToRealTime();
  } else {
    engine.timeScale.setViewport({
      viewStart: state.viewStart,
      viewEnd: state.viewEnd,
      barWidth: state.barWidth,
    });
  }

  engine.priceViewport.auto = state.priceAuto;
  engine.priceViewport.min = state.priceMin;
  engine.priceViewport.max = state.priceMax;
  engine.priceScale.updateLayout();
  engine.dirty = true;
  engine.timeAxisDirty = true;
  engine.overlayDirty = true;

  if (nextLength === 0) {
    engine.priceViewport.auto = true;
  }
}

function createDefinition(
  series: SeriesSnapshot,
  customCommands: Map<string, { current: readonly CustomLineCommand[] }>,
  visuals: Map<string, VisualState>,
) {
  const visualState = createVisualState(series.visual ?? EMPTY_VISUAL);
  visuals.set(series.id, visualState);

  switch (series.type) {
    case "candles":
      return createCandleDefinition(series, visualState);
    case "custom":
      {
        const commandState = { current: series.commands };
        customCommands.set(series.id, commandState);
        return createCustomDefinition(series, commandState, visualState);
      }
    case "histogram":
    case "line":
    case "step":
    case "dots":
    case "area":
      return withVisualAnnotations(
        createIndicatorSeries({
          id: series.id,
          label: series.label,
          color: series.color,
          visual: {
            kind: series.type === "histogram" ? "bars" : series.type,
            color: series.color,
            lineWidth: series.lineWidth,
            layer: series.layer,
            priceTagColor: series.priceTagColor,
            ...(series.type === "histogram" || series.type === "area"
              ? { baseValue: series.baseValue }
              : {}),
            ...(series.type === "histogram"
              ? { negativeColor: series.negativeColor }
              : {}),
          },
        }),
        visualState,
      );
  }
}

function seriesData(series: SeriesSnapshot): readonly unknown[] {
  const pointColors = new Map(
    (series.visual?.pointColors ?? []).map(({ time, color }) => [time, color]),
  );
  return series.data.map((point) => {
    const color = pointColors.get(point.time);
    return color === undefined ? { ...point } : { ...point, color };
  });
}

function createTimeToIndex(
  points: readonly { time: number }[],
): ReadonlyMap<number, number> {
  const timeToIndex = new Map<number, number>();
  points.forEach((point, index) => timeToIndex.set(point.time, index));
  return timeToIndex;
}

function createVisualState(snapshot: PrimitiveVisualSnapshot): VisualState {
  return {
    current: snapshot,
    pointColorsByTime: createPointColorMap(snapshot),
  };
}

function setVisualState(
  state: VisualState,
  snapshot: PrimitiveVisualSnapshot,
): void {
  state.current = snapshot;
  state.pointColorsByTime = createPointColorMap(snapshot);
}

function createPointColorMap(
  snapshot: PrimitiveVisualSnapshot,
): ReadonlyMap<number, string> {
  return new Map(snapshot.pointColors.map(({ time, color }) => [time, color]));
}

function createCandleDefinition(
  snapshot: CandleSeriesSnapshot,
  visualState: VisualState,
): SeriesDefinition<CandlePoint, CandlePoint, EmptyParams> {
  let timeToIndex: ReadonlyMap<number, number> = new Map();
  return {
    id: snapshot.id,
    label: snapshot.label,
    color: snapshot.color,
    layer: snapshot.layer,
    priceTagColor: snapshot.bullColor,
    params: {},

    compute(data) {
      timeToIndex = createTimeToIndex(data);
      return [...data];
    },

    render(
      ctx: CanvasRenderingContext2D,
      pane: MainPane,
      engine: ChartEngine,
      _data: readonly CandlePoint[],
      values: readonly CandlePoint[],
      _params: EmptyParams,
      priceMin: number,
      priceMax: number,
    ) {
      const start = Math.max(0, Math.floor(engine.viewStart));
      const end = Math.min(
        values.length,
        Math.ceil(engine.viewEnd || values.length),
      );
      const bodyWidth = Math.max(1, Math.floor(engine.barWidth * 0.68));

      ctx.save();
      ctx.lineWidth = 1;

      for (let index = start; index < end; index += 1) {
        const candle = values[index];
        if (!candle) continue;

        const x = Math.round(engine.utils.xOf(index));
        const highY = engine.utils.yOf(candle.high, pane, priceMin, priceMax);
        const lowY = engine.utils.yOf(candle.low, pane, priceMin, priceMax);
        const openY = engine.utils.yOf(candle.open, pane, priceMin, priceMax);
        const closeY = engine.utils.yOf(candle.close, pane, priceMin, priceMax);
        const color =
          candle.color ??
          (candle.close >= candle.open
            ? snapshot.bullColor
            : snapshot.bearColor);

        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, highY);
        ctx.lineTo(x + 0.5, lowY);
        ctx.stroke();

        const top = Math.min(openY, closeY);
        const height = Math.max(1, Math.abs(closeY - openY));
        const left = Math.round(x - bodyWidth / 2);

        if (candle.close >= candle.open) {
          ctx.strokeStyle = color;
          ctx.strokeRect(left, top, bodyWidth, height);
        } else {
          ctx.fillStyle = color;
          ctx.fillRect(left, top, bodyWidth, height);
        }
      }

      ctx.restore();
      drawPrimitiveAnnotations(
        ctx,
        pane,
        engine,
        visualState.current.annotations,
        timeToIndex,
        start,
        end,
        priceMin,
        priceMax,
      );
    },

    tooltipRow(values, index) {
      const candle = values[index];
      if (!candle) return null;
      const color =
        candle.color ??
        (candle.close >= candle.open
          ? snapshot.bullColor
          : snapshot.bearColor);
      return {
        label: snapshot.label,
        value: `O ${candle.open.toFixed(2)}  H ${candle.high.toFixed(2)}  L ${candle.low.toFixed(2)}  C ${candle.close.toFixed(2)}`,
        color,
      };
    },

    priceTags(_data, values) {
      const last = values.at(-1);
      return last
        ? [
            {
              value: last.close,
              color:
                last.color ??
                (last.close >= last.open
                  ? snapshot.bullColor
                  : snapshot.bearColor),
              label: "",
            },
          ]
        : [];
    },

    valueRange(data, _values, start, end) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let index = start; index < end; index += 1) {
        const candle = data[index];
        if (!candle) continue;
        lo = Math.min(lo, candle.low);
        hi = Math.max(hi, candle.high);
      }
      return Number.isFinite(lo) && Number.isFinite(hi) ? { lo, hi } : null;
    },

    legend(data, _values, index) {
      const candle = data[index];
      if (!candle) return [];
      const color =
        candle.color ??
        (candle.close >= candle.open
          ? snapshot.bullColor
          : snapshot.bearColor);
      return [
        { label: "O", value: candle.open.toFixed(2), color },
        { label: "H", value: candle.high.toFixed(2), color },
        { label: "L", value: candle.low.toFixed(2), color },
        { label: "C", value: candle.close.toFixed(2), color },
        { label: "V", value: candle.volume.toFixed(2), color },
      ];
    },
  };
}

function withVisualAnnotations(
  definition: ReturnType<typeof createIndicatorSeries>,
  visualState: VisualState,
): ReturnType<typeof createIndicatorSeries> {
  const compute = definition.compute;
  const render = definition.render;
  let timeToIndex: ReadonlyMap<number, number> = new Map();
  return {
    ...definition,
    compute(data, params) {
      const values = compute(data, params);
      timeToIndex = createTimeToIndex(values);
      return values;
    },
    render(
      ctx,
      pane,
      engine,
      data,
      values,
      params,
      priceMin,
      priceMax,
    ) {
      render(ctx, pane, engine, data, values, params, priceMin, priceMax);
      const start = Math.max(0, Math.floor(engine.viewStart));
      const end = Math.min(values.length, Math.ceil(engine.viewEnd));
      drawPrimitiveAnnotations(
        ctx,
        pane,
        engine,
        visualState.current.annotations,
        timeToIndex,
        start,
        end,
        priceMin,
        priceMax,
      );
    },
  };
}

function createCustomDefinition(
  snapshot: CustomSeriesSnapshot,
  commandState: { current: readonly CustomLineCommand[] },
  visualState: VisualState,
): SeriesDefinition<ValuePoint, ValuePoint, EmptyParams> {
  let timeToIndex: ReadonlyMap<number, number> = new Map();
  return {
    id: snapshot.id,
    label: snapshot.label,
    color: snapshot.color,
    layer: snapshot.layer,
    priceTagColor: snapshot.priceTagColor,
    params: {},

    compute(data) {
      timeToIndex = createTimeToIndex(data);
      return [...data];
    },

    render(
      ctx: CanvasRenderingContext2D,
      pane: MainPane,
      engine: ChartEngine,
      _data: readonly ValuePoint[],
      values: readonly ValuePoint[],
      _params: EmptyParams,
      priceMin: number,
      priceMax: number,
    ) {
      const start = Math.max(0, Math.floor(engine.viewStart));
      const end = Math.min(
        values.length,
        Math.ceil(engine.viewEnd || values.length),
      );

      for (const command of commandState.current) {
        drawCustomLine(
          ctx,
          pane,
          engine,
          command,
          timeToIndex,
          start,
          end,
          priceMin,
          priceMax,
          visualState.pointColorsByTime,
        );
      }
      drawPrimitiveAnnotations(
        ctx,
        pane,
        engine,
        visualState.current.annotations,
        timeToIndex,
        start,
        end,
        priceMin,
        priceMax,
      );
    },

    tooltipRow(values, index) {
      const point = values[index];
      if (!point || point.value === null) return null;
      return {
        label: snapshot.label,
        value: point.value.toPrecision(8),
        color: point.color ?? snapshot.color,
      };
    },

    priceTags(_data, values) {
      const latest = [...values]
        .reverse()
        .find((point) => point.value !== null);
      return latest
        ? [
            {
              value: latest.value!,
              color: latest.color ?? snapshot.priceTagColor,
              label: "",
            },
          ]
        : [];
    },

    valueRange(_data, values, start, end) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let index = start; index < end; index += 1) {
        const value = values[index]?.value;
        if (value === null || value === undefined) continue;
        lo = Math.min(lo, value);
        hi = Math.max(hi, value);
      }
      for (const command of commandState.current) {
        for (const point of command.points) {
          if (point) {
            lo = Math.min(lo, point.value);
            hi = Math.max(hi, point.value);
          }
        }
      }
      return Number.isFinite(lo) && Number.isFinite(hi) ? { lo, hi } : null;
    },

    legend(data, _values, index) {
      const point = data[index];
      if (!point || point.value === null) return [];
      return [
        {
          label: snapshot.label,
          value: point.value.toPrecision(8),
          color: point.color ?? snapshot.color,
        },
      ];
    },
  };
}

function drawCustomLine(
  ctx: CanvasRenderingContext2D,
  pane: MainPane,
  engine: ChartEngine,
  command: CustomLineCommand,
  timeToIndex: ReadonlyMap<number, number>,
  start: number,
  end: number,
  priceMin: number,
  priceMax: number,
  pointColors: ReadonlyMap<number, string>,
): void {
  ctx.save();
  ctx.lineWidth = command.lineWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const visibleEnd = end - 1;
  let previous: { index: number; value: number; time: number } | null = null;
  for (const point of command.points) {
    const index = point ? timeToIndex.get(point.time) : undefined;
    if (!point || index === undefined) {
      previous = null;
      continue;
    }

    const current = { index, value: point.value, time: point.time };
    if (previous && visibleEnd >= start) {
      const clipped = clipLineSegment(previous, current, start, visibleEnd);
      if (clipped) {
        ctx.strokeStyle = pointColors.get(previous.time) ?? command.color;
        ctx.beginPath();
        ctx.moveTo(engine.utils.xOf(clipped.startIndex), engine.utils.yOf(
          clipped.startValue,
          pane,
          priceMin,
          priceMax,
        ));
        ctx.lineTo(engine.utils.xOf(clipped.endIndex), engine.utils.yOf(
          clipped.endValue,
          pane,
          priceMin,
          priceMax,
        ));
        ctx.stroke();
      }
    }
    previous = current;
  }

  ctx.restore();
}

function drawPrimitiveAnnotations(
  ctx: CanvasRenderingContext2D,
  pane: MainPane,
  engine: ChartEngine,
  annotations: readonly PrimitiveVisualAnnotation[],
  timeToIndex: ReadonlyMap<number, number>,
  start: number,
  end: number,
  priceMin: number,
  priceMax: number,
): void {
  if (annotations.length === 0 || end <= start) return;

  for (const annotation of annotations) {
    const index = timeToIndex.get(annotation.time);
    if (index === undefined || index < start || index >= end) continue;

    const x = engine.utils.xOf(index);
    const y = engine.utils.yOf(annotation.value, pane, priceMin, priceMax);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    if (annotation.type === "marker") {
      drawPrimitiveMarker(ctx, annotation, x, y);
      if (annotation.label) {
        drawPrimitiveLabel(ctx, annotation.label, annotation.color, x + 7, y - 8);
      }
    } else {
      drawPrimitiveLabel(ctx, annotation.text, annotation.color, x + 5, y - 8);
    }
  }
}

function drawPrimitiveMarker(
  ctx: CanvasRenderingContext2D,
  marker: Extract<PrimitiveVisualAnnotation, { type: "marker" }>,
  x: number,
  y: number,
): void {
  const radius = 5;
  ctx.save();
  ctx.beginPath();
  switch (marker.shape) {
    case "circle":
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      break;
    case "diamond":
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.closePath();
      break;
    case "arrowUp":
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y + radius);
      ctx.lineTo(x - radius, y + radius);
      ctx.closePath();
      break;
    case "arrowDown":
      ctx.moveTo(x - radius, y - radius);
      ctx.lineTo(x + radius, y - radius);
      ctx.lineTo(x, y + radius);
      ctx.closePath();
      break;
  }
  ctx.fillStyle = marker.color;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPrimitiveLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  color: string,
  x: number,
  y: number,
): void {
  ctx.save();
  ctx.font = "11px sans-serif";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(text).width;
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  ctx.fillRect(x - 3, y - 7, width + 6, 14);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function clipLineSegment(
  from: { index: number; value: number },
  to: { index: number; value: number },
  visibleStart: number,
  visibleEnd: number,
): {
  startIndex: number;
  startValue: number;
  endIndex: number;
  endValue: number;
} | null {
  const indexDelta = to.index - from.index;
  let startRatio = 0;
  let endRatio = 1;

  if (indexDelta === 0) {
    if (from.index < visibleStart || from.index > visibleEnd) return null;
  } else {
    const startBoundary = (visibleStart - from.index) / indexDelta;
    const endBoundary = (visibleEnd - from.index) / indexDelta;
    startRatio = Math.max(0, Math.min(startBoundary, endBoundary));
    endRatio = Math.min(1, Math.max(startBoundary, endBoundary));
    if (startRatio > endRatio) return null;
  }

  return {
    startIndex: from.index + indexDelta * startRatio,
    startValue: from.value + (to.value - from.value) * startRatio,
    endIndex: from.index + indexDelta * endRatio,
    endValue: from.value + (to.value - from.value) * endRatio,
  };
}
