import { createChart } from "../../core/createChart";
import type { ChartEngine } from "../../core/ChartEngine";
import type {
  ChartEvent,
  MainPane,
  SeriesDefinition,
} from "../../core/types";
import { createIndicatorSeries } from "../../indicator/createIndicatorSeries";
import type {
  BandPoint,
  BandSeriesSnapshot,
  BarSeriesSnapshot,
  CandleSeriesSnapshot,
  ChartDocument,
  CustomDrawCommand,
  CustomLineCommand,
  CustomSeriesSnapshot,
  PrimitiveVisualAnnotation,
  PrimitiveVisualSnapshot,
  PriceLineSeriesSnapshot,
  ProfileInstanceSnapshot,
  ProfileSeriesSnapshot,
  ProfileTimePoint,
  ReferenceLinePoint,
  ReferenceLineStyle,
  SeriesSnapshot,
  TimeLineSeriesSnapshot,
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

interface ProfileState {
  current: ProfileSeriesSnapshot;
}

type ReferenceLineSnapshot = PriceLineSeriesSnapshot | TimeLineSeriesSnapshot;

interface ReferenceLineState {
  current: ReferenceLineSnapshot;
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
  customCommands: Map<string, { current: readonly CustomDrawCommand[] }>;
  profiles: Map<string, ProfileState>;
  referenceLines: Map<string, ReferenceLineState>;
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
      { current: readonly CustomDrawCommand[] }
    >();
    const profiles = new Map<string, ProfileState>();
    const referenceLines = new Map<string, ReferenceLineState>();
    const visuals = new Map<string, VisualState>();
    const instances = snapshot.series.map((series) => ({
      series,
      instance: engine.api.addSeries(
        createDefinition(
          series,
          customCommands,
          profiles,
          referenceLines,
          visuals,
        ),
      ),
    }));
    for (const entry of instances) {
      entry.instance.setData(seriesData(entry.series));
    }
    engine.api.assertSeriesTimeAlignment();

    return {
      host,
      engine,
      unsubscribe,
      structure,
      customCommands,
      profiles,
      referenceLines,
      visuals,
    };
  }

  private emit(event: ChartClientEvent): void {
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
        setVisualState(visualState, seriesVisual(series) ?? EMPTY_VISUAL);
      }
      if (series.type === "custom") {
        const commandState = mounted.customCommands.get(series.id);
        if (commandState) commandState.current = series.commands;
      }
      if (series.type === "profile") {
        const profileState = mounted.profiles.get(series.id);
        if (profileState) profileState.current = series;
      }
      if (series.type === "priceLine" || series.type === "timeLine") {
        const referenceLineState = mounted.referenceLines.get(series.id);
        if (referenceLineState) referenceLineState.current = series;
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
      ...(series.type === "candles" || series.type === "bars"
        ? { bullColor: series.bullColor, bearColor: series.bearColor }
        : series.type === "band"
        ? { fillOpacity: series.fillOpacity }
        : series.type === "profile"
        ? { maxWidth: series.maxWidth, opacity: series.opacity }
        : series.type === "priceLine" || series.type === "timeLine"
        ? {}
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
  customCommands: Map<string, { current: readonly CustomDrawCommand[] }>,
  profiles: Map<string, ProfileState>,
  referenceLines: Map<string, ReferenceLineState>,
  visuals: Map<string, VisualState>,
) {
  const visualState = createVisualState(seriesVisual(series) ?? EMPTY_VISUAL);
  visuals.set(series.id, visualState);

  switch (series.type) {
    case "candles":
      return createOhlcDefinition(series, visualState);
    case "bars":
      return createOhlcDefinition(series, visualState);
    case "band":
      return createBandDefinition(series);
    case "profile": {
      const state = { current: series };
      profiles.set(series.id, state);
      return createProfileDefinition(series, state);
    }
    case "priceLine":
    case "timeLine": {
      const state = { current: series };
      referenceLines.set(series.id, state);
      return createReferenceLineDefinition(series, state);
    }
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

function createProfileDefinition(
  snapshot: ProfileSeriesSnapshot,
  state: ProfileState,
): SeriesDefinition<ProfileTimePoint, ProfileTimePoint, EmptyParams> {
  return {
    id: snapshot.id,
    label: snapshot.label,
    color: snapshot.color,
    layer: snapshot.layer,
    priceTagColor: snapshot.color,
    params: {},

    compute(data) {
      return [...data];
    },

    render(
      ctx: CanvasRenderingContext2D,
      pane: MainPane,
      engine: ChartEngine,
      _data: readonly ProfileTimePoint[],
      values: readonly ProfileTimePoint[],
      _params: EmptyParams,
      priceMin: number,
      priceMax: number,
    ) {
      const current = state.current;
      for (const profile of current.profiles) {
        const bounds = profileBounds(
          profile,
          current.maxWidth,
          pane,
          engine,
          values,
        );
        if (!bounds) continue;

        const maxValue = profile.bins.reduce(
          (max, bin) =>
            Math.max(
              max,
              profile.metric === "delta" ? Math.abs(bin.value) : bin.value,
            ),
          0,
        );
        if (maxValue <= 0) continue;

        const width = bounds.right - bounds.left;
        if (width <= 0) continue;
        const center = bounds.left + width / 2;
        ctx.save();
        ctx.globalAlpha = current.opacity;
        for (const bin of profile.bins) {
          const highY = engine.utils.yOf(bin.high, pane, priceMin, priceMax);
          const lowY = engine.utils.yOf(bin.low, pane, priceMin, priceMax);
          const rawTop = Math.min(highY, lowY);
          const rawBottom = Math.max(highY, lowY);
          if (rawBottom <= 0 || rawTop >= pane.h) continue;
          const top = Math.max(0, rawTop);
          const bottom = Math.min(pane.h, rawBottom);
          const barHeight = Math.max(1, bottom - top);

          let left: number;
          let right: number;
          let color: string;
          if (profile.metric === "delta") {
            const barWidth = (Math.abs(bin.value) / maxValue) * (width / 2);
            left = bin.value < 0 ? center - barWidth : center;
            right = bin.value < 0 ? center : center + barWidth;
            color =
              bin.value < 0 ? profile.negativeColor : profile.positiveColor;
          } else {
            const barWidth = (bin.value / maxValue) * width;
            const align =
              profile.placement.type === "range"
                ? profile.placement.align ?? "left"
                : profile.placement.side ?? "right";
            left = align === "right" ? bounds.right - barWidth : bounds.left;
            right = align === "right" ? bounds.right : bounds.left + barWidth;
            color = profile.color;
          }

          left = Math.max(0, left);
          right = Math.min(pane.w, right);
          if (right <= left) continue;
          ctx.fillStyle = color;
          ctx.fillRect(left, top, right - left, barHeight);
        }
        ctx.restore();
      }
    },

    tooltipRow() {
      return null;
    },

    priceTags() {
      return [];
    },

    valueRange(_data, _values, start, end) {
      let lo = Infinity;
      let hi = -Infinity;
      for (const profile of state.current.profiles) {
        if (
          profile.placement.type === "range" &&
          !profileOverlapsVisibleRange(profile, state.current.data, start, end)
        ) {
          continue;
        }
        for (const bin of profile.bins) {
          lo = Math.min(lo, bin.low);
          hi = Math.max(hi, bin.high);
        }
      }
      return Number.isFinite(lo) && Number.isFinite(hi) ? { lo, hi } : null;
    },

    legend() {
      return [];
    },
  };
}

function createReferenceLineDefinition(
  snapshot: ReferenceLineSnapshot,
  state: ReferenceLineState,
): SeriesDefinition<ReferenceLinePoint, ReferenceLinePoint, EmptyParams> {
  return {
    id: snapshot.id,
    label: snapshot.label,
    color: snapshot.color,
    layer: snapshot.layer,
    priceTagColor: snapshot.color,
    params: {},

    compute(data) {
      return [...data];
    },

    render(
      ctx,
      pane,
      engine,
      _data,
      values,
      _params,
      priceMin,
      priceMax,
    ) {
      const current = state.current;
      if (current.type === "priceLine") {
        const y = engine.utils.yOf(current.price, pane, priceMin, priceMax);
        if (!Number.isFinite(y) || y < 0 || y > pane.h) return;
        drawReferenceLine(ctx, current, 0, y, pane.w, y);
        if (current.text) {
          drawPrimitiveLabel(
            ctx,
            current.text,
            current.color,
            5,
            Math.max(8, Math.min(pane.h - 8, y - 8)),
          );
        }
        return;
      }

      const logicalIndex = timeToVisibleLogicalIndex(current.time, values);
      if (logicalIndex === undefined) return;
      const x = engine.utils.xOf(logicalIndex);
      if (!Number.isFinite(x) || x < 0 || x > pane.w) return;
      drawReferenceLine(ctx, current, x, 0, x, pane.h);
      if (current.text) {
        const textWidth = ctx.measureText(current.text).width;
        const labelX =
          x + textWidth + 10 <= pane.w
            ? x + 5
            : Math.max(5, x - textWidth - 5);
        drawPrimitiveLabel(ctx, current.text, current.color, labelX, 12);
      }
    },

    tooltipRow() {
      return null;
    },

    priceTags() {
      const current = state.current;
      return current.type === "priceLine" && current.axisLabel
        ? [
            {
              value: current.price,
              color: current.color,
              label: "",
              drawLine: false,
            },
          ]
        : [];
    },

    legend() {
      return [];
    },
  };
}

function drawReferenceLine(
  ctx: CanvasRenderingContext2D,
  line: ReferenceLineSnapshot,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): void {
  ctx.save();
  ctx.strokeStyle = line.color;
  ctx.lineWidth = line.lineWidth;
  ctx.setLineDash(referenceLineDash(line.lineStyle, line.lineWidth));
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function referenceLineDash(
  style: ReferenceLineStyle,
  lineWidth: number,
): number[] {
  switch (style) {
    case "dashed":
      return [6, 4];
    case "dotted":
      return [lineWidth, lineWidth * 2];
    case "solid":
      return [];
  }
}

function timeToVisibleLogicalIndex(
  time: number,
  values: readonly ReferenceLinePoint[],
): number | undefined {
  if (values.length === 0) return undefined;
  if (values.length === 1) {
    return time === values[0]!.time ? 0 : undefined;
  }
  if (time < values[0]!.time || time > values.at(-1)!.time) {
    return undefined;
  }
  return timeToLogicalIndex(time, values);
}

function profileBounds(
  profile: ProfileInstanceSnapshot,
  maxWidth: number,
  pane: MainPane,
  engine: ChartEngine,
  values: readonly ProfileTimePoint[],
): { left: number; right: number } | null {
  if (profile.placement.type === "edge") {
    const width = Math.min(maxWidth, pane.w);
    return profile.placement.side === "left"
      ? { left: 0, right: width }
      : { left: pane.w - width, right: pane.w };
  }

  if (values.length === 1) {
    const time = values[0]!.time;
    if (
      time < profile.placement.startTime ||
      time > profile.placement.endTime
    ) {
      return null;
    }

    const center = engine.utils.xOf(0);
    const halfWidth = Math.max(1, engine.barWidth) / 2;
    const left = Math.max(0, center - halfWidth);
    const right = Math.min(pane.w, center + halfWidth);
    return right > left ? { left, right } : null;
  }

  const startIndex = timeToLogicalIndex(profile.placement.startTime, values);
  const endIndex = timeToLogicalIndex(profile.placement.endTime, values);
  if (startIndex === undefined || endIndex === undefined) return null;
  const startX = engine.utils.xOf(startIndex);
  const endX = engine.utils.xOf(endIndex);
  const left = Math.max(0, Math.min(startX, endX));
  const right = Math.min(pane.w, Math.max(startX, endX));
  return right > left ? { left, right } : null;
}

function profileOverlapsVisibleRange(
  profile: ProfileInstanceSnapshot,
  timeline: readonly ProfileTimePoint[],
  start: number,
  end: number,
): boolean {
  if (profile.placement.type !== "range") return true;
  if (timeline.length === 1) {
    const time = timeline[0]!.time;
    return (
      time >= profile.placement.startTime &&
      time <= profile.placement.endTime &&
      start <= 0 &&
      end > 0
    );
  }

  const profileStart = timeToLogicalIndex(profile.placement.startTime, timeline);
  const profileEnd = timeToLogicalIndex(profile.placement.endTime, timeline);
  return (
    profileStart !== undefined &&
    profileEnd !== undefined &&
    profileEnd >= start &&
    profileStart < end
  );
}

function createBandDefinition(
  snapshot: BandSeriesSnapshot,
): SeriesDefinition<BandPoint, BandPoint, EmptyParams> {
  return {
    id: snapshot.id,
    label: snapshot.label,
    color: snapshot.color,
    layer: snapshot.layer,
    priceTagColor: snapshot.color,
    params: {},

    compute(data) {
      return [...data];
    },

    render(
      ctx,
      pane,
      engine,
      _data,
      values,
      _params,
      priceMin,
      priceMax,
    ) {
      const start = Math.max(0, Math.floor(engine.viewStart));
      const end = Math.min(values.length, Math.ceil(engine.viewEnd));
      if (end - start < 2) return;

      ctx.save();
      ctx.globalAlpha = snapshot.fillOpacity;
      ctx.fillStyle = snapshot.color;
      for (let index = start; index < end - 1; index += 1) {
        const upper = values[index];
        const lower = values[index + 1];
        if (
          !upper ||
          !lower ||
          !isFiniteValue(upper.upper) ||
          !isFiniteValue(upper.lower) ||
          !isFiniteValue(lower.upper) ||
          !isFiniteValue(lower.lower)
        ) {
          continue;
        }

        const x1 = engine.utils.xOf(index);
        const x2 = engine.utils.xOf(index + 1);
        ctx.beginPath();
        ctx.moveTo(
          x1,
          engine.utils.yOf(upper.upper, pane, priceMin, priceMax),
        );
        ctx.lineTo(
          x2,
          engine.utils.yOf(lower.upper, pane, priceMin, priceMax),
        );
        ctx.lineTo(
          x2,
          engine.utils.yOf(lower.lower, pane, priceMin, priceMax),
        );
        ctx.lineTo(
          x1,
          engine.utils.yOf(upper.lower, pane, priceMin, priceMax),
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },

    tooltipRow(values, index) {
      const point = values[index];
      if (!point || !isFiniteValue(point.upper) || !isFiniteValue(point.lower)) {
        return null;
      }
      return {
        label: snapshot.label,
        value: `${formatBandValue(point.upper)} – ${formatBandValue(point.lower)}`,
        color: snapshot.color,
      };
    },

    priceTags() {
      return [];
    },

    valueRange(_data, values, start, end) {
      let lo = Infinity;
      let hi = -Infinity;
      const visibleStart = Math.max(0, Math.floor(start));
      const visibleEnd = Math.min(values.length, Math.ceil(end));
      for (let index = visibleStart; index < visibleEnd - 1; index += 1) {
        const first = values[index];
        const second = values[index + 1];
        if (
          !first ||
          !second ||
          !isFiniteValue(first.upper) ||
          !isFiniteValue(first.lower) ||
          !isFiniteValue(second.upper) ||
          !isFiniteValue(second.lower)
        ) {
          continue;
        }
        lo = Math.min(lo, first.upper, first.lower, second.upper, second.lower);
        hi = Math.max(hi, first.upper, first.lower, second.upper, second.lower);
      }
      return Number.isFinite(lo) && Number.isFinite(hi) ? { lo, hi } : null;
    },

    legend(_data, values, index) {
      const point = values[index];
      if (!point || !isFiniteValue(point.upper) || !isFiniteValue(point.lower)) {
        return [];
      }
      return [
        {
          label: snapshot.label,
          value: `${formatBandValue(point.upper)} – ${formatBandValue(point.lower)}`,
          color: snapshot.color,
        },
      ];
    },
  };
}

function seriesData(series: SeriesSnapshot): readonly unknown[] {
  const pointColors = new Map(
    (seriesVisual(series)?.pointColors ?? []).map(({ time, color }) => [
      time,
      color,
    ]),
  );
  return series.data.map((point) => {
    const color = pointColors.get(point.time);
    return color === undefined ? { ...point } : { ...point, color };
  });
}

function seriesVisual(
  series: SeriesSnapshot,
): PrimitiveVisualSnapshot | undefined {
  return "visual" in series ? series.visual : undefined;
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

function createOhlcDefinition(
  snapshot: CandleSeriesSnapshot | BarSeriesSnapshot,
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
        if (snapshot.type === "bars") {
          const tickCenter = x + 0.5;
          ctx.moveTo(tickCenter - bodyWidth / 2, openY);
          ctx.lineTo(tickCenter, openY);
          ctx.moveTo(tickCenter, closeY);
          ctx.lineTo(tickCenter + bodyWidth / 2, closeY);
          ctx.stroke();
          continue;
        }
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
  commandState: { current: readonly CustomDrawCommand[] },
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
        if (command.type === "line") {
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
        } else if (command.type === "rectangle") {
          drawCustomRectangle(
            ctx,
            pane,
            engine,
            command,
            values,
            priceMin,
            priceMax,
          );
        } else {
          drawCustomTimeRange(ctx, pane, engine, command, values);
        }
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
        if (command.type === "line") {
          for (const point of command.points) {
            if (point) {
              lo = Math.min(lo, point.value);
              hi = Math.max(hi, point.value);
            }
          }
        } else if (command.type === "rectangle") {
          lo = Math.min(lo, command.bottomValue);
          hi = Math.max(hi, command.topValue);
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
  if (command.extend && command.points.length === 2) {
    const [first, second] = command.points;
    const firstIndex = first ? timeToIndex.get(first.time) : undefined;
    const secondIndex = second ? timeToIndex.get(second.time) : undefined;
    if (
      first &&
      second &&
      firstIndex !== undefined &&
      secondIndex !== undefined &&
      firstIndex !== secondIndex &&
      visibleEnd >= start
    ) {
      const left = firstIndex < secondIndex
        ? { index: firstIndex, value: first.value, time: first.time }
        : { index: secondIndex, value: second.value, time: second.time };
      const right = firstIndex < secondIndex
        ? { index: secondIndex, value: second.value, time: second.time }
        : { index: firstIndex, value: first.value, time: first.time };
      const slope = (right.value - left.value) / (right.index - left.index);
      const extendLeft = command.extend === "left" || command.extend === "both";
      const extendRight = command.extend === "right" || command.extend === "both";
      const fromIndex = extendLeft ? start : left.index;
      const toIndex = extendRight ? visibleEnd : right.index;
      const from = {
        index: fromIndex,
        value: left.value + slope * (fromIndex - left.index),
      };
      const to = {
        index: toIndex,
        value: left.value + slope * (toIndex - left.index),
      };
      const clipped = clipLineSegment(from, to, start, visibleEnd);
      if (clipped) {
        ctx.strokeStyle = pointColors.get(left.time) ?? command.color;
        ctx.beginPath();
        ctx.moveTo(
          engine.utils.xOf(clipped.startIndex),
          engine.utils.yOf(clipped.startValue, pane, priceMin, priceMax),
        );
        ctx.lineTo(
          engine.utils.xOf(clipped.endIndex),
          engine.utils.yOf(clipped.endValue, pane, priceMin, priceMax),
        );
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
  }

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

function drawCustomRectangle(
  ctx: CanvasRenderingContext2D,
  pane: MainPane,
  engine: ChartEngine,
  command: Extract<CustomDrawCommand, { type: "rectangle" }>,
  values: readonly ValuePoint[],
  priceMin: number,
  priceMax: number,
): void {
  const startIndex = timeToLogicalIndex(command.startTime, values);
  const endIndex = timeToLogicalIndex(command.endTime, values);
  if (startIndex === undefined || endIndex === undefined) return;

  const x1 = engine.utils.xOf(startIndex);
  const x2 = engine.utils.xOf(endIndex);
  const left = Math.max(0, Math.min(x1, x2));
  const right = Math.min(pane.w, Math.max(x1, x2));
  if (right <= left) return;

  const y1 = engine.utils.yOf(command.topValue, pane, priceMin, priceMax);
  const y2 = engine.utils.yOf(command.bottomValue, pane, priceMin, priceMax);
  const top = Math.min(y1, y2);
  const bottom = Math.max(y1, y2);

  ctx.save();
  ctx.globalAlpha = command.fillOpacity;
  ctx.fillStyle = command.color;
  ctx.fillRect(left, top, right - left, bottom - top);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = command.color;
  ctx.lineWidth = command.lineWidth;
  ctx.strokeRect(left, top, right - left, bottom - top);
  ctx.restore();
}

function drawCustomTimeRange(
  ctx: CanvasRenderingContext2D,
  pane: MainPane,
  engine: ChartEngine,
  command: Extract<CustomDrawCommand, { type: "timeRange" }>,
  values: readonly ValuePoint[],
): void {
  const startIndex = timeToLogicalIndex(command.startTime, values);
  const endIndex = timeToLogicalIndex(command.endTime, values);
  if (startIndex === undefined || endIndex === undefined) return;

  const x1 = engine.utils.xOf(startIndex);
  const x2 = engine.utils.xOf(endIndex);
  const left = Math.max(0, Math.min(x1, x2));
  const right = Math.min(pane.w, Math.max(x1, x2));
  if (right <= left) return;

  ctx.save();
  ctx.globalAlpha = command.opacity;
  ctx.fillStyle = command.color;
  ctx.fillRect(left, 0, right - left, pane.h);
  ctx.restore();
}

function timeToLogicalIndex(
  time: number,
  values: readonly { time: number }[],
): number | undefined {
  if (values.length === 0 || !Number.isFinite(time)) return undefined;
  if (values.length === 1) return 0;

  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (values[middle]!.time < time) low = middle + 1;
    else high = middle;
  }

  if (low < values.length && values[low]!.time === time) return low;

  const leftIndex = Math.max(0, low - 1);
  const rightIndex = Math.min(values.length - 1, low);
  const leftTime = values[leftIndex]!.time;
  const rightTime = values[rightIndex]!.time;
  if (leftIndex === rightIndex) {
    const previousIndex = Math.max(0, leftIndex - 1);
    const nextIndex = Math.min(values.length - 1, rightIndex + 1);
    const interval =
      values[nextIndex]!.time - values[previousIndex]!.time;
    if (interval <= 0) return leftIndex;
    return leftIndex + (time - leftTime) / (interval / (nextIndex - previousIndex));
  }
  return leftIndex + (time - leftTime) / (rightTime - leftTime);
}

function isFiniteValue(value: number | null): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function formatBandValue(value: number): string {
  return Number(value.toPrecision(8)).toString();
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
