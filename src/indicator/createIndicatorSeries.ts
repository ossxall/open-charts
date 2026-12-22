import type { IndicatorVisual } from "./visual.js";
import { parseIndicatorVisual } from "./visual.js";
import type { ChartEngine } from "../core/ChartEngine";
import type { PriceRange } from "../core/_visiblePriceRange";
import type {
  LegendItem,
  MainPane,
  SeriesDefinition,
} from "../core/types";

/** A scalar value aligned to one chart timestamp. */
export interface IndicatorPoint {
  time: number;
  value: number | null;
  /** Optional per-point visual override supplied by snapshot adapters. */
  color?: string;
}

export interface IndicatorSeriesOptions {
  id: string;
  label: string;
  color: string;
  visual?: IndicatorVisual;
}

/**
 * Creates a reusable Open Charts series for indicators that return one
 * `(number | null)[]`. Null and non-finite values create gaps in the drawing.
 *
 * Use a separate chart instance for the indicator when its value scale is
 * unrelated to the OHLC price scale.
 */
export function createIndicatorSeries(
  options: IndicatorSeriesOptions,
): SeriesDefinition<
  IndicatorPoint,
  IndicatorPoint,
  Record<string, never>,
  LegendItem
> {
  const visual = parseIndicatorVisual({
    color: options.color,
    ...options.visual,
  });
  if (visual.fillBetween !== undefined) {
    throw new Error(
      "createIndicatorSeries does not support fillBetween; use a paired-series adapter",
    );
  }

  const kind = visual.kind ?? "line";
  const lineWidth = visual.lineWidth ?? 2;
  const baseline = visual.baseValue ?? 0;
  const color = visual.color ?? options.color;
  const negativeColor = visual.negativeColor ?? color;

  return {
    id: options.id,
    label: options.label,
    color,
    layer: visual.layer ?? "foreground",
    priceTagColor: visual.priceTagColor ?? color,
    params: {},

    compute(data) {
      return [...data];
    },

    render(
      ctx: CanvasRenderingContext2D,
      pane: MainPane,
      engine: ChartEngine,
      _data: readonly IndicatorPoint[],
      values: readonly IndicatorPoint[],
      _params: Record<string, never>,
      priceMin: number,
      priceMax: number,
    ) {
      const start = Math.max(0, Math.floor(engine.viewStart));
      const end = Math.min(values.length, Math.ceil(engine.viewEnd));
      const points: Array<{ x: number; y: number; value: number }> = [];
      const flush = () => {
        if (points.length === 0) return;
        drawSegment(
          ctx,
          pane,
          engine,
          points,
          kind,
          color,
          negativeColor,
          lineWidth,
          baseline,
          priceMin,
          priceMax,
          visual.fillOpacity ?? 0.2,
        );
        points.length = 0;
      };

      for (let index = start; index < end; index += 1) {
        const value = values[index]?.value;
        if (typeof value !== "number" || !Number.isFinite(value)) {
          flush();
          continue;
        }
        points.push({
          x: engine.utils.xOf(index),
          y: engine.utils.yOf(value, pane, priceMin, priceMax),
          value,
          ...(values[index]?.color === undefined
            ? {}
            : { color: values[index]!.color }),
        });
      }
      flush();
    },

    tooltipRow(values, index) {
      const value = values[index]?.value;
      if (typeof value !== "number" || !Number.isFinite(value)) return null;
      return {
        label: options.label,
        value: formatValue(value),
        color: values[index]?.color ?? color,
      };
    },

    priceTags(_data, values) {
      const index = latestFiniteIndex(values);
      const point = index === null ? undefined : values[index];
      return point === undefined
        ? []
        : [
            {
              value: point.value!,
              color: visual.priceTagColor ?? point.color ?? color,
              label: "",
            },
          ];
    },

    valueRange(
      _data,
      values,
      start,
      end,
    ): PriceRange | null {
      let lo = Infinity;
      let hi = -Infinity;
      for (let index = start; index < end; index += 1) {
        const value = values[index]?.value;
        if (typeof value !== "number" || !Number.isFinite(value)) continue;
        lo = Math.min(lo, value);
        hi = Math.max(hi, value);
      }
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;

      if (kind === "bars" || kind === "area") {
        lo = Math.min(lo, baseline);
        hi = Math.max(hi, baseline);
      }
      return { lo, hi };
    },

    legend(data, values, index) {
      const point = data[index];
      const value = values[index]?.value;
      if (
        !point ||
        typeof value !== "number" ||
        !Number.isFinite(value)
      ) {
        return [];
      }
      return [
        {
          label: options.label,
          value: formatValue(value),
          color: values[index]?.color ?? color,
        },
      ];
    },
  };
}

function drawSegment(
  ctx: CanvasRenderingContext2D,
  pane: MainPane,
  engine: ChartEngine,
  points: readonly {
    x: number;
    y: number;
    value: number;
    color?: string;
  }[],
  kind: NonNullable<IndicatorVisual["kind"]> | "line",
  color: string,
  negativeColor: string,
  lineWidth: number,
  baseline: number,
  priceMin: number,
  priceMax: number,
  fillOpacity: number,
): void {
  if (kind === "bars") {
    const zeroY = engine.utils.yOf(baseline, pane, priceMin, priceMax);
    const width = Math.max(1, engine.barWidth - 1);
    for (const point of points) {
      const top = Math.min(point.y, zeroY);
      const height = Math.max(1, Math.abs(point.y - zeroY));
      ctx.fillStyle =
        point.color ?? (point.value < baseline ? negativeColor : color);
      ctx.fillRect(Math.round(point.x - width / 2), top, width, height);
    }
    return;
  }

  if (kind === "dots") {
    ctx.save();
    for (const point of points) {
      ctx.fillStyle = point.color ?? color;
      ctx.beginPath();
      ctx.arc(point.x, point.y, Math.max(2, lineWidth + 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (kind === "area") {
    const baselineY = engine.utils.yOf(baseline, pane, priceMin, priceMax);
    ctx.save();
    ctx.globalAlpha = fillOpacity;
    for (let index = 0; index < points.length - 1; index += 1) {
      const current = points[index]!;
      const next = points[index + 1]!;
      ctx.fillStyle = current.color ?? color;
      ctx.beginPath();
      ctx.moveTo(current.x, baselineY);
      ctx.lineTo(current.x, current.y);
      ctx.lineTo(next.x, next.y);
      ctx.lineTo(next.x, baselineY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (points.length === 1) {
    ctx.strokeStyle = points[0]!.color ?? color;
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, points[0]!.y);
    ctx.stroke();
    ctx.restore();
    return;
  }
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index]!;
    const current = points[index + 1]!;
    ctx.strokeStyle = previous.color ?? color;
    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    if (kind === "step") {
      ctx.lineTo(current.x, previous.y);
    }
    ctx.lineTo(current.x, current.y);
    ctx.stroke();
  }
  ctx.restore();
}

function latestFiniteIndex(
  values: readonly IndicatorPoint[],
): number | null {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = values[index]?.value;
    if (typeof value === "number" && Number.isFinite(value)) return index;
  }
  return null;
}

function formatValue(value: number): string {
  return Number(value.toPrecision(8)).toString();
}
