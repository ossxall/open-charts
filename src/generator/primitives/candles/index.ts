import type { CandleOptions, OHLCV } from "./types";
import type { PrimitiveVisualContext } from "../shared/types";
import { validateTimeline } from "../shared/timeline";

export const DEFAULT_BULL_COLOR = "#26a69a";
export const DEFAULT_BEAR_COLOR = "#ef5350";

export function createCandlePrimitive(
  data: readonly OHLCV[],
  options: CandleOptions,
  visual?: (context: PrimitiveVisualContext<OHLCV>) => void,
) {
  return {
    type: "candles" as const,
    options: { ...options },
    data: cloneCandles(data),
    visual,
  };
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
