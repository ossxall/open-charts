import {
  createAreaPrimitive,
  DEFAULT_AREA_COLOR,
} from "../primitives/area";
import type {
  BandOptions,
  BandPoint,
  BandSeriesSnapshot,
} from "../primitives/band/types";
import {
  createCandlePrimitive,
  DEFAULT_BEAR_COLOR,
  DEFAULT_BULL_COLOR,
} from "../primitives/candles";
import {
  createCustomPrimitive,
  DEFAULT_CUSTOM_COLOR,
} from "../primitives/custom";
import {
  createDotsPrimitive,
  DEFAULT_DOTS_COLOR,
} from "../primitives/dots";
import {
  createHistogramPrimitive,
  DEFAULT_HISTOGRAM_COLOR,
} from "../primitives/histogram";
import {
  createLinePrimitive,
  DEFAULT_LINE_COLOR,
} from "../primitives/line";
import {
  cloneProfileInstances,
  DEFAULT_PROFILE_COLOR,
  normalizeProfileInstances,
  validateProfileOptions,
} from "../primitives/profile";
import type {
  ProfileInstance,
  ProfileOptions,
  ProfileSeriesSnapshot,
} from "../primitives/profile/types";
import {
  DEFAULT_REFERENCE_LINE_COLOR,
  REFERENCE_LINE_STYLES,
} from "../primitives/referenceLine";
import type {
  PriceLineOptions,
  PriceLineSeriesSnapshot,
  TimeLineOptions,
  TimeLineSeriesSnapshot,
} from "../primitives/referenceLine/types";
import {
  assertSameTimeline,
  validateTimeline,
} from "../primitives/shared/timeline";
import { cloneScalarValues } from "../primitives/shared/cloneScalarValues";
import {
  createStepPrimitive,
  DEFAULT_STEP_COLOR,
} from "../primitives/step";
import type {
  PrimitiveKind,
  PrimitiveOptions,
  PrimitiveVisualAnnotation,
  PrimitiveVisualContext,
  PrimitiveVisualSnapshot,
  ScalarValue,
  ValuePoint,
  ValueSeriesSnapshot,
  PrimitiveLabelAnnotation,
  PrimitiveLabelOptions,
  PrimitiveMarkerAnnotation,
  PrimitiveMarkerOptions,
  PrimitiveMarkerShape,
  PrimitivePointColor,
} from "../primitives/shared/types";
import type {
  BarOptions,
  BarSeriesSnapshot,
  CandleOptions,
  CandleSeriesSnapshot,
  OHLCV,
} from "../primitives/candles/types";
import type {
  CustomDrawCommand,
  CustomDrawContext,
  CustomDrawPoint,
  CustomRectangleCommand,
  CustomRectangleOptions,
  CustomTimeRangeCommand,
  CustomTimeRangeOptions,
  CustomSeriesSnapshot,
} from "../primitives/custom/types";

export type {
  BandOptions,
  BandPoint,
  BandSeriesSnapshot,
} from "../primitives/band/types";
export type {
  ProfileBin,
  ProfileInstance,
  ProfileInstanceSnapshot,
  ProfileMetric,
  ProfileOptions,
  ProfilePlacement,
  ProfileSeriesSnapshot,
  ProfileTimePoint,
} from "../primitives/profile/types";
export type {
  PriceLineOptions,
  PriceLineSeriesSnapshot,
  ReferenceLineOptions,
  ReferenceLinePoint,
  ReferenceLineStyle,
  TimeLineOptions,
  TimeLineSeriesSnapshot,
} from "../primitives/referenceLine/types";
export type {
  BarOptions,
  BarSeriesSnapshot,
  CandleOptions,
  CandleSeriesSnapshot,
  OHLCV,
} from "../primitives/candles/types";
export type {
  CustomDrawCommand,
  CustomDrawContext,
  CustomDrawPoint,
  CustomLineCommand,
  CustomRectangleCommand,
  CustomRectangleOptions,
  CustomTimeRangeCommand,
  CustomTimeRangeOptions,
  CustomSeriesSnapshot,
} from "../primitives/custom/types";
export type {
  PrimitiveKind,
  PrimitiveOptions,
  PrimitiveVisualAnnotation,
  PrimitiveVisualContext,
  PrimitiveVisualSnapshot,
  ScalarValue,
  ValuePoint,
  ValueSeriesSnapshot,
  PrimitiveLabelAnnotation,
  PrimitiveLabelOptions,
  PrimitiveMarkerAnnotation,
  PrimitiveMarkerOptions,
  PrimitiveMarkerShape,
  PrimitivePointColor,
} from "../primitives/shared/types";

export interface ChartGeneratorOptions {
  id?: string;
  title?: string;
  /** Shared, strictly increasing Unix-seconds timeline for scalar series. */
  timeline?: readonly number[];
}

export type SeriesSnapshot =
  | CandleSeriesSnapshot
  | BarSeriesSnapshot
  | BandSeriesSnapshot
  | ProfileSeriesSnapshot
  | PriceLineSeriesSnapshot
  | TimeLineSeriesSnapshot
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
      type: "candles" | "bars";
      options: CandleOptions;
      data: readonly OHLCV[];
      visual?: (context: PrimitiveVisualContext<OHLCV>) => void;
    }
  | {
      type: "band";
      options: BandOptions;
      upper: readonly ScalarValue[];
      lower: readonly ScalarValue[];
    }
  | {
      type: "profile";
      options: ProfileOptions;
      profiles: readonly ProfileInstance[];
    }
  | {
      type: "priceLine";
      options: PriceLineOptions;
      price: number;
    }
  | {
      type: "timeLine";
      options: TimeLineOptions;
      time: number;
    }
  | {
      type: PrimitiveKind | "custom";
      options: PrimitiveOptions;
      data: readonly ScalarValue[];
      draw?: (context: CustomDrawContext) => void;
      visual?: (context: PrimitiveVisualContext<ScalarValue>) => void;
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

  /** Validates and returns the complete JSON-serializable chart document. */
  build(): ChartDocument {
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

  candles(
    data: readonly OHLCV[],
    options: CandleOptions = {},
    visual?: (context: PrimitiveVisualContext<OHLCV>) => void,
  ): this {
    if (this.pending.some((series) => series.type === "candles")) {
      throw new Error("A chart can contain only one candle series");
    }
    this.pending.push(createCandlePrimitive(data, options, visual));
    return this;
  }

  bars(
    data: readonly OHLCV[],
    options: BarOptions = {},
    visual?: (context: PrimitiveVisualContext<OHLCV>) => void,
  ): this {
    this.pending.push({
      type: "bars",
      options: { ...options },
      data: data.map((bar) => ({ ...bar })),
      visual,
    });
    return this;
  }

  line(
    data: readonly ScalarValue[],
    options: PrimitiveOptions = {},
    visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
  ): this {
    this.pending.push(createLinePrimitive(data, options, visual));
    return this;
  }

  step(
    data: readonly ScalarValue[],
    options: PrimitiveOptions = {},
    visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
  ): this {
    this.pending.push(createStepPrimitive(data, options, visual));
    return this;
  }

  dots(
    data: readonly ScalarValue[],
    options: PrimitiveOptions = {},
    visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
  ): this {
    this.pending.push(createDotsPrimitive(data, options, visual));
    return this;
  }

  area(
    data: readonly ScalarValue[],
    options: PrimitiveOptions = {},
    visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
  ): this {
    this.pending.push(createAreaPrimitive(data, options, visual));
    return this;
  }

  histogram(
    data: readonly ScalarValue[],
    options: PrimitiveOptions = {},
    visual?: (context: PrimitiveVisualContext<ScalarValue>) => void,
  ): this {
    this.pending.push(createHistogramPrimitive(data, options, visual));
    return this;
  }

  band(
    upper: readonly ScalarValue[],
    lower: readonly ScalarValue[],
    options: BandOptions = {},
  ): this {
    this.pending.push({
      type: "band",
      options: { ...options },
      upper: cloneScalarValues(upper),
      lower: cloneScalarValues(lower),
    });
    return this;
  }

  profile(
    profiles: readonly ProfileInstance[],
    options: ProfileOptions = {},
  ): this {
    this.pending.push({
      type: "profile",
      options: { ...options },
      profiles: cloneProfileInstances(profiles),
    });
    return this;
  }

  /** Adds a horizontal reference line at a price level. */
  priceLine(price: number, options: PriceLineOptions = {}): this {
    this.pending.push({
      type: "priceLine",
      options: { ...options },
      price,
    });
    return this;
  }

  /** Adds a vertical reference line at a chart timestamp. */
  timeLine(time: number, options: TimeLineOptions = {}): this {
    this.pending.push({
      type: "timeLine",
      options: { ...options },
      time,
    });
    return this;
  }

  custom(
    data: readonly ScalarValue[],
    options: PrimitiveOptions,
    draw: (context: CustomDrawContext) => void,
  ): this {
    this.pending.push(createCustomPrimitive(data, options, draw));
    return this;
  }

  snapshot(): ChartSnapshot {
    const ohlcSeries = this.pending.find(
      (series): series is Extract<PendingSeries, { type: "candles" | "bars" }> =>
        isOhlcSeries(series),
    );
    if (
      this.timeline === undefined &&
      ohlcSeries === undefined &&
      this.pending.length > 0
    ) {
      throw new Error("Charts without OHLC data require an explicit timeline");
    }
    const inferredTimeline =
      this.timeline ??
      ohlcSeries?.data.map((bar) => bar.time) ??
      [];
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

      if (pending.type === "priceLine" || pending.type === "timeLine") {
        const referenceOptions = pending.options;
        const coordinate =
          pending.type === "priceLine" ? pending.price : pending.time;
        if (!Number.isFinite(coordinate)) {
          throw new TypeError(
            `${pending.type === "priceLine" ? "Price" : "Time"} line coordinate must be finite`,
          );
        }
        if (
          referenceOptions.label !== undefined &&
          (typeof referenceOptions.label !== "string" ||
            referenceOptions.label.trim().length === 0 ||
            referenceOptions.label.length > MAX_REFERENCE_LINE_LABEL_LENGTH)
        ) {
          throw new TypeError(
            `Reference line labels must be non-empty strings of at most ${MAX_REFERENCE_LINE_LABEL_LENGTH} characters`,
          );
        }
        const lineWidth = referenceOptions.lineWidth ?? 1;
        if (!Number.isFinite(lineWidth) || lineWidth < 0.5 || lineWidth > 8) {
          throw new RangeError(
            "Reference line lineWidth must be between 0.5 and 8",
          );
        }
        const lineStyle = referenceOptions.lineStyle ?? "solid";
        if (!REFERENCE_LINE_STYLES.has(lineStyle)) {
          throw new TypeError(
            `Unsupported reference line style '${lineStyle}'`,
          );
        }
        const color = referenceOptions.color ?? DEFAULT_REFERENCE_LINE_COLOR;
        const data = times.map((time) => ({ time }));
        const shared = {
          id,
          label,
          color,
          layer,
          ...(referenceOptions.label === undefined
            ? {}
            : { text: referenceOptions.label }),
          lineWidth,
          lineStyle,
          data,
        };
        if (pending.type === "priceLine") {
          if (
            pending.options.axisLabel !== undefined &&
            typeof pending.options.axisLabel !== "boolean"
          ) {
            throw new TypeError("Price line axisLabel must be a boolean");
          }
          return {
            type: "priceLine",
            ...shared,
            price: pending.price,
            axisLabel: pending.options.axisLabel ?? true,
          };
        }
        return {
          type: "timeLine",
          ...shared,
          time: pending.time,
        };
      }

      if (isOhlcSeries(pending)) {
        const color = pending.options.bullColor ?? DEFAULT_BULL_COLOR;
        assertSameTimeline(
          pending.data.map((bar) => bar.time),
          times,
          id,
        );
        return {
          type: pending.type,
          id,
          label,
          color,
          layer,
          bullColor: pending.options.bullColor ?? DEFAULT_BULL_COLOR,
          bearColor: pending.options.bearColor ?? DEFAULT_BEAR_COLOR,
          data: pending.data.map((bar) => ({ ...bar })),
          ...buildVisualSnapshot(pending.data, times, color, pending.visual),
        };
      }

      if (pending.type === "band") {
        if (
          pending.upper.length !== times.length ||
          pending.lower.length !== times.length
        ) {
          throw new RangeError(
            `Band series '${id}' must have upper and lower values matching its timeline length ${times.length}`,
          );
        }
        const color = pending.options.color ?? DEFAULT_BAND_COLOR;
        const fillOpacity = pending.options.fillOpacity ?? 0.2;
        if (
          !Number.isFinite(fillOpacity) ||
          fillOpacity < 0 ||
          fillOpacity > 1
        ) {
          throw new RangeError("Band fillOpacity must be between 0 and 1");
        }
        return {
          type: "band",
          id,
          label,
          color,
          layer,
          fillOpacity,
          data: times.map((time, pointIndex) => ({
            time,
            upper: pending.upper[pointIndex]!,
            lower: pending.lower[pointIndex]!,
          })),
        };
      }

      if (pending.type === "profile") {
        const { maxWidth, opacity } = validateProfileOptions(pending.options);
        const profiles = normalizeProfileInstances(
          pending.profiles,
          pending.options,
        );
        const color = pending.options.color ?? DEFAULT_PROFILE_COLOR;
        return {
          type: "profile",
          id,
          label,
          color,
          layer,
          maxWidth,
          opacity,
          profiles,
          data: times.map((time) => ({ time })),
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
        const commands: CustomDrawCommand[] = [];
        const frozenValues = Object.freeze([...pending.data]);
        const frozenTimes = Object.freeze([...times]);
        const timeSet = new Set(times);
        const visual = createVisualCollector(frozenValues, frozenTimes, color);
        const addLine: CustomDrawContext["line"] = (points, style = {}) => {
          const lineWidth =
            style.lineWidth ?? pending.options.lineWidth ?? 2;
          if (!Number.isFinite(lineWidth) || lineWidth < 0.5 || lineWidth > 8) {
            throw new RangeError("Custom lineWidth must be between 0.5 and 8");
          }
          if (
            style.extend !== undefined &&
            !CUSTOM_LINE_EXTENSIONS.has(style.extend)
          ) {
            throw new TypeError(
              "Custom line extend must be left, right, or both",
            );
          }
          if (
            style.extend !== undefined &&
            (points.length !== 2 ||
              points.some((point) => point === null) ||
              points[0]?.time === points[1]?.time)
          ) {
            throw new RangeError(
              "Extended custom lines require two non-null points at distinct timestamps",
            );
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
            ...(style.extend === undefined ? {} : { extend: style.extend }),
          });
        };
        const assertTimeRange = (startTime: number, endTime: number): void => {
          if (
            !Number.isFinite(startTime) ||
            !Number.isFinite(endTime) ||
            startTime >= endTime
          ) {
            throw new RangeError(
              "Drawing time ranges must use finite timestamps with startTime before endTime",
            );
          }
        };
        const addRectangle: CustomDrawContext["rectangle"] = (rectangle) => {
          assertTimeRange(rectangle.startTime, rectangle.endTime);
          if (
            !Number.isFinite(rectangle.topValue) ||
            !Number.isFinite(rectangle.bottomValue) ||
            rectangle.topValue < rectangle.bottomValue
          ) {
            throw new RangeError(
              "Rectangle topValue and bottomValue must be finite, with topValue at or above bottomValue",
            );
          }
          const fillOpacity = rectangle.fillOpacity ?? 0.2;
          if (
            !Number.isFinite(fillOpacity) ||
            fillOpacity < 0 ||
            fillOpacity > 1
          ) {
            throw new RangeError(
              "Rectangle fillOpacity must be between 0 and 1",
            );
          }
          const lineWidth = rectangle.lineWidth ?? 1;
          if (!Number.isFinite(lineWidth) || lineWidth < 0.5 || lineWidth > 8) {
            throw new RangeError(
              "Rectangle lineWidth must be between 0.5 and 8",
            );
          }
          commands.push({
            type: "rectangle",
            startTime: rectangle.startTime,
            endTime: rectangle.endTime,
            topValue: rectangle.topValue,
            bottomValue: rectangle.bottomValue,
            color:
              rectangle.color === undefined
                ? color
                : validateVisualColor(rectangle.color),
            fillOpacity,
            lineWidth,
          });
        };
        const addTimeRange: CustomDrawContext["timeRange"] = (range) => {
          assertTimeRange(range.startTime, range.endTime);
          const opacity = range.opacity ?? 0.12;
          if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
            throw new RangeError("Time-range opacity must be between 0 and 1");
          }
          commands.push({
            type: "timeRange",
            startTime: range.startTime,
            endTime: range.endTime,
            color:
              range.color === undefined
                ? color
                : validateVisualColor(range.color),
            opacity,
          });
        };
        const context: CustomDrawContext = Object.freeze({
          ...visual.context,
          line: addLine,
          rectangle: addRectangle,
          timeRange: addTimeRange,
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
          ...visual.snapshot(),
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
        ...buildVisualSnapshot(pending.data, times, color, pending.visual),
      };
    });

    return { id: this.id, title: this.title, series };
  }
}

function buildVisualSnapshot<TData>(
  data: readonly TData[],
  times: readonly number[],
  defaultColor: string,
  callback?: (context: PrimitiveVisualContext<TData>) => void,
): { visual?: PrimitiveVisualSnapshot } {
  if (!callback) return {};
  const collector = createVisualCollector(data, times, defaultColor);
  callback(collector.context);
  return collector.snapshot();
}

function createVisualCollector<TData>(
  data: readonly TData[],
  times: readonly number[],
  defaultColor: string,
): {
  context: PrimitiveVisualContext<TData>;
  snapshot: () => { visual?: PrimitiveVisualSnapshot };
} {
  const frozenData = Object.freeze(
    data.map((item) =>
      item !== null && typeof item === "object"
        ? Object.freeze({ ...item })
        : item,
    ),
  ) as readonly TData[];
  const frozenTimes = Object.freeze([...times]);
  const indexByTime = new Map(frozenTimes.map((time, index) => [time, index]));
  const pointColors = new Map<number, string>();
  const annotations: PrimitiveVisualAnnotation[] = [];

  const assertTime = (time: number): void => {
    if (!Number.isFinite(time) || !indexByTime.has(time)) {
      throw new RangeError(
        `Visual timestamps must match the primitive timeline: '${time}'`,
      );
    }
  };
  const assertCoordinate = (time: number, value: number): void => {
    assertTime(time);
    if (!Number.isFinite(value)) {
      throw new TypeError("Visual annotation values must be finite");
    }
  };

  const context: PrimitiveVisualContext<TData> = Object.freeze({
    data: frozenData,
    times: frozenTimes,
    indexOfTime(time: number) {
      return indexByTime.get(time);
    },
    colorAt(time: number, color: string) {
      assertTime(time);
      pointColors.set(time, validateVisualColor(color));
    },
    marker(options: PrimitiveMarkerOptions) {
      assertCoordinate(options.time, options.value);
      const shape = options.shape ?? "circle";
      if (!VISUAL_MARKER_SHAPES.has(shape)) {
        throw new TypeError(`Unsupported marker shape '${shape}'`);
      }
      if (
        options.label !== undefined &&
        (typeof options.label !== "string" ||
          options.label.length > MAX_VISUAL_LABEL_LENGTH)
      ) {
        throw new TypeError(
          `Marker labels must be strings of at most ${MAX_VISUAL_LABEL_LENGTH} characters`,
        );
      }
      annotations.push({
        type: "marker",
        time: options.time,
        value: options.value,
        shape,
        color:
          options.color === undefined
            ? defaultColor
            : validateVisualColor(options.color),
        ...(options.label === undefined ? {} : { label: options.label }),
      });
    },
    label(options: PrimitiveLabelOptions) {
      assertCoordinate(options.time, options.value);
      if (
        typeof options.text !== "string" ||
        options.text.trim().length === 0 ||
        options.text.length > MAX_VISUAL_LABEL_LENGTH
      ) {
        throw new TypeError(
          `Visual labels must be non-empty strings of at most ${MAX_VISUAL_LABEL_LENGTH} characters`,
        );
      }
      annotations.push({
        type: "label",
        time: options.time,
        value: options.value,
        text: options.text,
        color:
          options.color === undefined
            ? defaultColor
            : validateVisualColor(options.color),
      });
    },
  });

  return {
    context,
    snapshot() {
      if (pointColors.size === 0 && annotations.length === 0) return {};
      return {
        visual: {
          pointColors: frozenTimes.flatMap((time) => {
            const color = pointColors.get(time);
            return color === undefined ? [] : [{ time, color }];
          }),
          annotations: annotations.map((annotation) => ({ ...annotation })),
        },
      };
    },
  };
}

const VISUAL_MARKER_SHAPES = new Set<PrimitiveMarkerShape>([
  "circle",
  "diamond",
  "arrowUp",
  "arrowDown",
]);
const MAX_VISUAL_LABEL_LENGTH = 128;
const MAX_REFERENCE_LINE_LABEL_LENGTH = 128;
const DEFAULT_BAND_COLOR = "#60a5fa";
const CUSTOM_LINE_EXTENSIONS = new Set(["left", "right", "both"]);
const VISUAL_COLOR_PATTERN =
  /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|[a-z]{1,24})$/i;

function validateVisualColor(color: string): string {
  if (
    typeof color !== "string" ||
    color.length > 32 ||
    !VISUAL_COLOR_PATTERN.test(color)
  ) {
    throw new TypeError(
      "Visual colors must be CSS color keywords or hex colors",
    );
  }
  return color;
}

function defaultColor(type: PendingSeries["type"]): string {
  switch (type) {
    case "candles":
    case "bars":
      return DEFAULT_BULL_COLOR;
    case "band":
      return DEFAULT_BAND_COLOR;
    case "histogram":
      return DEFAULT_HISTOGRAM_COLOR;
    case "custom":
      return DEFAULT_CUSTOM_COLOR;
    case "profile":
      return DEFAULT_PROFILE_COLOR;
    case "priceLine":
    case "timeLine":
      return DEFAULT_REFERENCE_LINE_COLOR;
    case "area":
      return DEFAULT_AREA_COLOR;
    case "dots":
      return DEFAULT_DOTS_COLOR;
    case "line":
      return DEFAULT_LINE_COLOR;
    case "step":
      return DEFAULT_STEP_COLOR;
  }
}

function isOhlcSeries(
  series: PendingSeries,
): series is Extract<PendingSeries, { type: "candles" | "bars" }> {
  return series.type === "candles" || series.type === "bars";
}

