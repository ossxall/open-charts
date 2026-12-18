import { expect, test, vi } from "vitest";
import type { ChartEngine } from "../core/ChartEngine";
import type { AnySeriesDefinition } from "../core/types";
import { addSeries } from "./addSeries";

vi.mock("../ui/_updateIndicatorLegend", () => ({
  _updateIndicatorLegend: vi.fn(),
}));

function createDefinition(id: string): AnySeriesDefinition {
  return {
    id,
    label: id,
    color: "#fff",
    layer: "foreground",
    priceTagColor: "#fff",
    params: {},
    compute: () => [],
    render: () => {},
    tooltipRow: () => null,
    priceTags: () => [],
    legend: () => [],
  };
}

test("keeps the first added series primary when further series are registered", () => {
  const engine = {
    _primarySeriesId: null,
    _series: new Map(),
    emit: vi.fn(),
  } as unknown as ChartEngine;

  const primary = addSeries(engine, createDefinition("ohlc"));
  const overlay = addSeries(engine, createDefinition("indicator"));

  expect(engine._primarySeriesId).toBe("ohlc");
  expect(engine._series.get("ohlc")).toBe(primary);
  expect(engine._series.get("indicator")).toBe(overlay);
});

test("keeps the same primary ID when that series is replaced", () => {
  const engine = {
    _primarySeriesId: null,
    _series: new Map(),
    emit: vi.fn(),
  } as unknown as ChartEngine;

  addSeries(engine, createDefinition("ohlc"));
  const replacement = addSeries(engine, createDefinition("ohlc"));

  expect(engine._primarySeriesId).toBe("ohlc");
  expect(engine._series.get("ohlc")).toBe(replacement);
});
