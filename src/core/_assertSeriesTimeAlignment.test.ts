import { expect, test } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import { _assertSeriesTimeAlignment } from "./_assertSeriesTimeAlignment";

interface TestSeries {
  def: { id: string };
  data: Array<{ time: number }>;
}

function createSeries(id: string, times: number[]): TestSeries {
  return {
    def: { id },
    data: times.map((time) => ({ time })),
  };
}

function createEngine(
  series: TestSeries[],
  primaryId: string | null = null,
): ChartEngine {
  return {
    _series: new Map(series.map((entry) => [entry.def.id, entry])),
    _primarySeriesId: primaryId,
  } as unknown as ChartEngine;
}

test("accepts populated series with identical timelines and empty overlays", () => {
  const engine = createEngine([
    createSeries("ohlc", [10, 20, 30]),
    createSeries("moving-average", [10, 20, 30]),
    createSeries("not-loaded-yet", []),
  ]);

  expect(() => _assertSeriesTimeAlignment(engine)).not.toThrow();
});

test("rejects a series whose timestamps differ from the primary timeline", () => {
  const engine = createEngine([
    createSeries("ohlc", [10, 20, 30]),
    createSeries("indicator", [10, 21, 30]),
  ]);

  expect(() => _assertSeriesTimeAlignment(engine)).toThrow(
    /Series "indicator" timestamp at index 1/,
  );
});

test("validates against the selected primary rather than registry order", () => {
  const engine = createEngine(
    [
      createSeries("overlay", [10, 20]),
      createSeries("ohlc", [10, 21]),
    ],
    "ohlc",
  );

  expect(() => _assertSeriesTimeAlignment(engine)).toThrow(
    /Series "overlay" timestamp at index 1/,
  );
});

test("rejects series with a different number of timestamps", () => {
  const engine = createEngine([
    createSeries("ohlc", [10, 20, 30]),
    createSeries("indicator", [10, 20]),
  ]);

  expect(() => _assertSeriesTimeAlignment(engine)).toThrow(
    /Series "indicator" has 2 timestamps/,
  );
});

test("rejects duplicate or non-finite timestamps", () => {
  const duplicate = createEngine([
    createSeries("ohlc", [10, 20, 20]),
  ]);
  const nonFinite = createEngine([
    createSeries("ohlc", [10, Number.NaN]),
  ]);

  expect(() => _assertSeriesTimeAlignment(duplicate)).toThrow(
    /strictly increasing/,
  );
  expect(() => _assertSeriesTimeAlignment(nonFinite)).toThrow(
    /invalid timestamp/,
  );
});

test("rejects populated overlays when the primary series is empty", () => {
  const engine = createEngine([
    createSeries("ohlc", []),
    createSeries("indicator", [10]),
  ]);

  expect(() => _assertSeriesTimeAlignment(engine)).toThrow(
    /Primary series "ohlc" has no data/,
  );
});
