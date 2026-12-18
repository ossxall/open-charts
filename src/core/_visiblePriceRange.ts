import type { ChartEngine } from "./ChartEngine";
import { _primarySeries } from "./_primarySeries";

export type PriceRange = {
  lo: number;
  hi: number;
};

export function _visiblePriceRange(engine: ChartEngine): PriceRange {
  // Use the manually panned price viewport when auto scaling is disabled.
  if (!engine.priceViewport.auto) {
    return {
      lo: engine.priceViewport.min,
      hi: engine.priceViewport.max,
    };
  }

  const series = [...engine._series.values()];
  const primary = _primarySeries(engine);

  if (!primary?.data.length) {
    return { lo: 0, hi: 1 };
  }

  const start = Math.max(0, engine.viewStart);
  const end =
    engine.viewEnd === 0
      ? primary.data.length
      : Math.min(primary.data.length, engine.viewEnd);

  let lo = Infinity;
  let hi = -Infinity;

  for (const entry of series) {
    if (!entry.enabled) continue;

    const seriesStart = Math.min(start, entry.data.length);
    const seriesEnd = Math.min(end, entry.data.length);
    if (seriesEnd <= seriesStart) continue;

    const range = entry.def.valueRange
      ? entry.def.valueRange(
          entry.data,
          entry.values,
          seriesStart,
          seriesEnd,
          entry.params,
        )
      : entry === primary
        ? _ohlcRange(entry.data, seriesStart, seriesEnd)
        : null;

    if (
      !range ||
      !Number.isFinite(range.lo) ||
      !Number.isFinite(range.hi) ||
      range.lo > range.hi
    ) {
      continue;
    }

    lo = Math.min(lo, range.lo);
    hi = Math.max(hi, range.hi);
  }

  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    return { lo: 0, hi: 1 };
  }

  const range = hi - lo;
  const pad = range > 0 ? range * 0.06 : Math.max(Math.abs(lo) * 0.01, 1);

  return {
    lo: lo - pad,
    hi: hi + pad,
  };
}

function _ohlcRange(
  data: readonly unknown[],
  start: number,
  end: number,
): PriceRange | null {
  let lo = Infinity;
  let hi = -Infinity;

  for (let index = start; index < end; index++) {
    const bar = data[index] as
      | { low?: unknown; high?: unknown }
      | undefined;
    if (
      typeof bar?.low !== "number" ||
      typeof bar.high !== "number" ||
      !Number.isFinite(bar.low) ||
      !Number.isFinite(bar.high) ||
      bar.low > bar.high
    ) {
      continue;
    }

    lo = Math.min(lo, bar.low);
    hi = Math.max(hi, bar.high);
  }

  return Number.isFinite(lo) && Number.isFinite(hi) ? { lo, hi } : null;
}
