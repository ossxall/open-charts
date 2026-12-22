export interface OHLCV {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function createOHLCV(count: number): OHLCV[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError("count must be a non-negative integer");
  }

  const bars: OHLCV[] = [];
  let previousClose = 100;

  for (let i = 0; i < count; i++) {
    const open = previousClose;
    const close = open + (i % 2 === 0 ? 1 : -0.5);

    bars.push({
      time: i + 1,
      open,
      high: Math.max(open, close) + 1,
      low: Math.min(open, close) - 1,
      close,
      volume: 100 + i,
    });

    previousClose = close;
  }

  return bars;
}
