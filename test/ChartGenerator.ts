import type { OHLCV } from "./utils";

export type ScalarValue = number | null;
export type PrimitiveKind = "line" | "step" | "dots" | "area" | "histogram";

export interface PrimitiveOptions {
  id?: string;
  label?: string;
  color?: string;
  layer?: "background" | "foreground";
  priceTagColor?: string;
  lineWidth?: number;
  baseValue?: number;
  negativeColor?: string;
}

export interface CandleOptions {
  id?: string;
  label?: string;
  bullColor?: string;
  bearColor?: string;
  layer?: "background" | "foreground";
}

export interface ChartGeneratorOptions {
  id?: string;
  title?: string;
  /** Shared, strictly increasing Unix-seconds timeline for scalar series. */
  timeline?: readonly number[];
}

export interface ValuePoint {
  time: number;
  value: ScalarValue;
}

export interface CustomDrawPoint {
  time: number;
  value: number;
}

export interface CustomLineCommand {
  type: "line";
  points: readonly (CustomDrawPoint | null)[];
  color: string;
  lineWidth: number;
}

export interface CustomDrawContext {
  readonly data: readonly ScalarValue[];
  readonly times: readonly number[];
  /** Add a line using time/value coordinates, never screen pixels. */
  line(
    points: readonly (CustomDrawPoint | null)[],
    style?: { color?: string; lineWidth?: number },
  ): void;
}

interface SnapshotSeriesBase {
  id: string;
  label: string;
  color: string;
  layer: "background" | "foreground";
}

export interface CandleSeriesSnapshot extends SnapshotSeriesBase {
  type: "candles";
  bullColor: string;
  bearColor: string;
  data: readonly OHLCV[];
}

export interface ValueSeriesSnapshot extends SnapshotSeriesBase {
  type: PrimitiveKind;
  priceTagColor: string;
  lineWidth: number;
  baseValue: number;
  negativeColor: string;
  data: readonly ValuePoint[];
}

export interface CustomSeriesSnapshot extends SnapshotSeriesBase {
  type: "custom";
  priceTagColor: string;
  data: readonly ValuePoint[];
  commands: readonly CustomLineCommand[];
}

export type SeriesSnapshot =
  | CandleSeriesSnapshot
  | ValueSeriesSnapshot
  | CustomSeriesSnapshot;

export interface ChartSnapshot {
  id: string;
  title: string;
  series: readonly SeriesSnapshot[];
}

export interface ChartDocument {
  schemaVersion: 1;
  charts: readonly ChartSnapshot[];
}

type PendingSeries =
  | {
      type: "candles";
      options: CandleOptions;
      data: readonly OHLCV[];
    }
  | {
      type: PrimitiveKind | "custom";
      options: PrimitiveOptions;
      data: readonly ScalarValue[];
      draw?: (context: CustomDrawContext) => void;
    };

export class ChartGenerator {
  private readonly charts: ChartBuilder[] = [];

  createChart(options: ChartGeneratorOptions = {}): ChartBuilder {
    const index = this.charts.length + 1;
    const chart = new ChartBuilder(
      options.id ?? `chart-${index}`,
      options.title ?? `Chart ${index}`,
      options.timeline === undefined
        ? undefined
        : validateTimeline(options.timeline),
    );
    this.charts.push(chart);
    return chart;
  }

  /** Rebuilds and returns the complete JSON-serializable chart document. */
  update(): ChartDocument {
    const charts = this.charts.map((chart) => chart.snapshot());
    const chartIds = new Set<string>();
    for (const chart of charts) {
      if (!chart.id.trim() || chartIds.has(chart.id)) {
        throw new Error(`Chart IDs must be non-empty and unique: '${chart.id}'`);
      }
      chartIds.add(chart.id);
    }
    return {
      schemaVersion: 1,
      charts,
    };
  }
}

export class ChartBuilder {
  private readonly pending: PendingSeries[] = [];

  constructor(
    private readonly id: string,
    private readonly title: string,
    private readonly timeline?: readonly number[],
  ) {}

  candles(data: readonly OHLCV[], options: CandleOptions = {}): this {
    if (this.pending.some((series) => series.type === "candles")) {
      throw new Error("A chart can contain only one candle series");
    }
    this.pending.push({
      type: "candles",
      options: { ...options },
      data: cloneCandles(data),
    });
    return this;
  }

  line(data: readonly ScalarValue[], options: PrimitiveOptions = {}): this {
    return this.addValues("line", data, options);
  }

  step(data: readonly ScalarValue[], options: PrimitiveOptions = {}): this {
    return this.addValues("step", data, options);
  }

  dots(data: readonly ScalarValue[], options: PrimitiveOptions = {}): this {
    return this.addValues("dots", data, options);
  }

  area(data: readonly ScalarValue[], options: PrimitiveOptions = {}): this {
    return this.addValues("area", data, options);
  }

  histogram(
    data: readonly ScalarValue[],
    options: PrimitiveOptions = {},
  ): this {
    return this.addValues("histogram", data, options);
  }

  custom(
    data: readonly ScalarValue[],
    options: PrimitiveOptions,
    draw: (context: CustomDrawContext) => void,
  ): this {
    if (typeof draw !== "function") {
      throw new TypeError("Custom primitive requires a draw callback");
    }
    this.pending.push({
      type: "custom",
      options: { ...options },
      data: cloneScalarValues(data),
      draw,
    });
    return this;
  }

  snapshot(): ChartSnapshot {
    const candleSeries = this.pending.find(
      (series): series is Extract<PendingSeries, { type: "candles" }> =>
        series.type === "candles",
    );
    const inferredTimeline =
      this.timeline ??
      candleSeries?.data.map((bar) => bar.time) ??
      Array.from(
        { length: Math.max(0, ...this.pending.map((series) => series.data.length)) },
        (_, index) => index,
      );
    const times = validateTimeline(inferredTimeline);
    const ids = new Set<string>();

    const series = this.pending.map((pending, index): SeriesSnapshot => {
      const options = pending.options;
      const id = options.id ?? `${pending.type}-${index + 1}`;
      if (!id.trim() || ids.has(id)) {
        throw new Error(`Series IDs must be non-empty and unique: '${id}'`);
      }
      ids.add(id);

      const label = options.label ?? id;
      const layer = options.layer ?? "foreground";

      if (pending.type === "candles") {
        const color = pending.options.bullColor ?? "#26a69a";
        assertSameTimeline(
          pending.data.map((bar) => bar.time),
          times,
          id,
        );
        return {
          type: "candles",
          id,
          label,
          color,
          layer,
          bullColor: pending.options.bullColor ?? "#26a69a",
          bearColor: pending.options.bearColor ?? "#ef5350",
          data: pending.data.map((bar) => ({ ...bar })),
        };
      }

      const color = pending.options.color ?? defaultColor(pending.type);
      if (pending.data.length !== times.length) {
        throw new RangeError(
          `Series '${id}' has ${pending.data.length} values; expected ${times.length} for its timeline`,
        );
      }

      const data = pending.data.map((value, pointIndex) => ({
        time: times[pointIndex]!,
        value,
      }));

      if (pending.type === "custom") {
        const commands: CustomLineCommand[] = [];
        const frozenValues = Object.freeze([...pending.data]);
        const frozenTimes = Object.freeze([...times]);
        const timeSet = new Set(times);
        const addLine: CustomDrawContext["line"] = (points, style = {}) => {
          const lineWidth =
            style.lineWidth ?? pending.options.lineWidth ?? 2;
          if (!Number.isFinite(lineWidth) || lineWidth < 0.5 || lineWidth > 8) {
            throw new RangeError("Custom lineWidth must be between 0.5 and 8");
          }
          const pointCopies = points.map((point) => {
            if (point === null) return null;
            if (
              !Number.isFinite(point.time) ||
              !Number.isFinite(point.value) ||
              !timeSet.has(point.time)
            ) {
              throw new TypeError(
                "Custom line points must use finite values on the chart timeline",
              );
            }
            return { time: point.time, value: point.value };
          });
          commands.push({
            type: "line",
            points: pointCopies,
            color: style.color ?? color,
            lineWidth,
          });
        };
        const context: CustomDrawContext = Object.freeze({
          data: frozenValues,
          times: frozenTimes,
          line: addLine,
        });
        pending.draw?.(context);
        return {
          type: "custom",
          id,
          label,
          color,
          layer,
          priceTagColor: pending.options.priceTagColor ?? color,
          data,
          commands,
        };
      }

      const lineWidth = pending.options.lineWidth ?? 2;
      const baseValue = pending.options.baseValue ?? 0;
      if (!Number.isFinite(lineWidth) || lineWidth < 0.5 || lineWidth > 8) {
        throw new RangeError("lineWidth must be between 0.5 and 8");
      }
      if (!Number.isFinite(baseValue)) {
        throw new TypeError("baseValue must be finite");
      }
      return {
        type: pending.type,
        id,
        label,
        color,
        layer,
        priceTagColor: pending.options.priceTagColor ?? color,
        lineWidth,
        baseValue,
        negativeColor: pending.options.negativeColor ?? color,
        data,
      };
    });

    return { id: this.id, title: this.title, series };
  }

  private addValues(
    type: PrimitiveKind,
    data: readonly ScalarValue[],
    options: PrimitiveOptions,
  ): this {
    this.pending.push({
      type,
      options: { ...options },
      data: cloneScalarValues(data),
    });
    return this;
  }
}

function cloneScalarValues(values: readonly ScalarValue[]): ScalarValue[] {
  if (!Array.isArray(values)) {
    throw new TypeError("Primitive data must be an array");
  }
  return values.map((value) =>
    typeof value === "number" && Number.isFinite(value) ? value : null,
  );
}

function cloneCandles(data: readonly OHLCV[]): OHLCV[] {
  if (!Array.isArray(data)) {
    throw new TypeError("Candle data must be an array");
  }
  const candles = data.map((bar, index) => {
    if (
      !bar ||
      !Number.isFinite(bar.time) ||
      !Number.isFinite(bar.open) ||
      !Number.isFinite(bar.high) ||
      !Number.isFinite(bar.low) ||
      !Number.isFinite(bar.close) ||
      !Number.isFinite(bar.volume) ||
      bar.low > bar.high ||
      bar.low > Math.min(bar.open, bar.close) ||
      bar.high < Math.max(bar.open, bar.close)
    ) {
      throw new TypeError(`Invalid OHLCV candle at index ${index}`);
    }
    return { ...bar };
  });
  validateTimeline(candles.map((bar) => bar.time));
  return candles;
}

function validateTimeline(timeline: readonly number[]): number[] {
  if (!Array.isArray(timeline)) {
    throw new TypeError("Timeline must be an array");
  }
  let previous = Number.NEGATIVE_INFINITY;
  return timeline.map((time, index) => {
    if (!Number.isFinite(time) || time <= previous) {
      throw new RangeError(
        `Timeline must contain strictly increasing finite values (index ${index})`,
      );
    }
    previous = time;
    return time;
  });
}

function assertSameTimeline(
  actual: readonly number[],
  expected: readonly number[],
  seriesId: string,
): void {
  if (
    actual.length !== expected.length ||
    actual.some((time, index) => time !== expected[index])
  ) {
    throw new RangeError(
      `Candle series '${seriesId}' does not match the chart timeline`,
    );
  }
}

function defaultColor(type: PendingSeries["type"]): string {
  switch (type) {
    case "candles":
      return "#26a69a";
    case "histogram":
      return "#ab47bc";
    case "custom":
      return "#ff9800";
    default:
      return "#e7e8ea";
  }
}

