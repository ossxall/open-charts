import { expect, test, vi } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import type { PriceRange } from "./_visiblePriceRange";
import { _visiblePriceRange } from "./_visiblePriceRange";

interface TestBar {
  time: number;
  low?: number;
  high?: number;
}

interface TestSeries {
  def: {
    valueRange?: (
      data: readonly TestBar[],
      values: readonly unknown[],
      start: number,
      end: number,
      params: Record<string, unknown>,
    ) => PriceRange | null;
  };
  data: TestBar[];
  values: unknown[];
  params: Record<string, unknown>;
  enabled: boolean;
}

function createSeries(
  data: TestBar[],
  options: {
    valueRange?: TestSeries["def"]["valueRange"];
    enabled?: boolean;
  } = {},
): TestSeries {
  return {
    def: {
      ...(options.valueRange ? { valueRange: options.valueRange } : {}),
    },
    data,
    values: [],
    params: {},
    enabled: options.enabled ?? true,
  };
}

function createEngine(
  series: TestSeries[],
  options: {
    auto?: boolean;
    min?: number;
    max?: number;
    viewStart?: number;
    viewEnd?: number;
    primaryIndex?: number;
  } = {},
): ChartEngine {
  return {
    _series: new Map(
      series.map((entry, index) => [String(index), entry]),
    ),
    _primarySeriesId:
      options.primaryIndex == null ? null : String(options.primaryIndex),
    priceViewport: {
      auto: options.auto ?? true,
      min: options.min ?? 0,
      max: options.max ?? 1,
    },
    viewStart: options.viewStart ?? 0,
    viewEnd: options.viewEnd ?? 0,
  } as unknown as ChartEngine;
}

test("unions visible ranges from enabled series and pads the result once", () => {
  const primary = createSeries(
    [{ time: 1, low: 10, high: 20 }],
    { valueRange: vi.fn(() => ({ lo: 10, hi: 20 })) },
  );
  const overlay = createSeries(
    [{ time: 1 }],
    { valueRange: vi.fn(() => ({ lo: 7, hi: 24 })) },
  );
  const hidden = createSeries(
    [{ time: 1 }],
    {
      enabled: false,
      valueRange: vi.fn(() => ({ lo: -100, hi: 100 })),
    },
  );

  const range = _visiblePriceRange(createEngine([primary, overlay, hidden]));

  expect(range.lo).toBeCloseTo(5.98);
  expect(range.hi).toBeCloseTo(25.02);
  expect(hidden.def.valueRange).not.toHaveBeenCalled();
});

test("uses primary OHLC values as the fallback over the visible window", () => {
  const primary = createSeries([
    { time: 1, low: 1, high: 3 },
    { time: 2, low: 10, high: 20 },
    { time: 3, low: 5, high: 7 },
  ]);

  const range = _visiblePriceRange(
    createEngine([primary], { viewStart: 1, viewEnd: 2 }),
  );

  expect(range.lo).toBeCloseTo(9.4);
  expect(range.hi).toBeCloseTo(20.6);
});

test("uses the explicitly selected primary even when it is not first in the registry", () => {
  const overlay = createSeries([{ time: 1 }], {
    enabled: false,
  });
  const primary = createSeries([{ time: 1, low: 10, high: 20 }]);

  const range = _visiblePriceRange(
    createEngine([overlay, primary], { primaryIndex: 1 }),
  );

  expect(range.lo).toBeCloseTo(9.4);
  expect(range.hi).toBeCloseTo(20.6);
});

test("ignores series with no visible values or invalid ranges", () => {
  const primary = createSeries(
    [{ time: 1, low: 10, high: 20 }],
    { valueRange: vi.fn(() => null) },
  );
  const invalid = createSeries(
    [{ time: 1 }],
    { valueRange: vi.fn(() => ({ lo: Number.NaN, hi: 5 })) },
  );

  expect(_visiblePriceRange(createEngine([primary, invalid]))).toEqual({
    lo: 0,
    hi: 1,
  });
});

test("manual price viewport takes precedence over series ranges", () => {
  const valueRange = vi.fn(() => ({ lo: 10, hi: 20 }));
  const primary = createSeries([{ time: 1 }], { valueRange });

  expect(
    _visiblePriceRange(
      createEngine([primary], {
        auto: false,
        min: 4,
        max: 9,
      }),
    ),
  ).toEqual({ lo: 4, hi: 9 });
  expect(valueRange).not.toHaveBeenCalled();
});
