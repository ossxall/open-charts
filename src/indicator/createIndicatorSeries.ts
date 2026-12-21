import type { IndicatorVisual } from "../../visual/index.js";
import { parseIndicatorVisual } from "../../visual/index.js";
import type { ChartEngine } from "../core/ChartEngine";
import type { PriceRange } from "../core/_visiblePriceRange";
import type {
  MainPane,
  SeriesDefinition,
} from "../core/types";

/** A scalar value aligned to one chart timestamp. */
export interface IndicatorPoint {
  time: number;
  value: number | null;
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
  Record<string, never>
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
        color,
      };
    },

    priceTags(_data, values) {
      const value = latestFiniteValue(values);
      return value === null
        ? []
        : [{ value, color: visual.priceTagColor ?? color, label: "" }];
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
      return [{ label: options.label, value: formatValue(value), color }];
    },
  };
}

function drawSegment(
  ctx: CanvasRenderingContext2D,
  pane: MainPane,
  engine: ChartEngine,
  points: readonly { x: number; y: number; value: number }[],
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
      ctx.fillStyle = point.value < baseline ? negativeColor : color;
      ctx.fillRect(Math.round(point.x - width / 2), top, width, height);
    }
    return;
  }

  if (kind === "dots") {
    ctx.save();
    ctx.fillStyle = color;
    for (const point of points) {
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
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0]!.x, baselineY);
    for (const point of points) ctx.lineTo(point.x, point.y);
    ctx.lineTo(points.at(-1)!.x, baselineY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]!;
    const current = points[index]!;
    if (kind === "step") {
      ctx.lineTo(current.x, previous.y);
    }
    ctx.lineTo(current.x, current.y);
  }
  ctx.stroke();
  ctx.restore();
}

function latestFiniteValue(
  values: readonly IndicatorPoint[],
): number | null {
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = values[index]?.value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return null;
}

function formatValue(value: number): string {
  return Number(value.toPrecision(8)).toString();
}
