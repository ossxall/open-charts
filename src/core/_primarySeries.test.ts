import { expect, test } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import { _primarySeries } from "./_primarySeries";

test("resolves the registered primary independently of Map iteration order", () => {
  const first = { def: { id: "first" } };
  const primary = { def: { id: "primary" } };
  const engine = {
    _primarySeriesId: "primary",
    _series: new Map([
      ["first", first],
      ["primary", primary],
    ]),
  } as unknown as ChartEngine;

  expect(_primarySeries(engine)).toBe(primary);
});

test("falls back to the first registered series when no primary ID is set", () => {
  const first = { def: { id: "first" } };
  const engine = {
    _primarySeriesId: null,
    _series: new Map([["first", first]]),
  } as unknown as ChartEngine;

  expect(_primarySeries(engine)).toBe(first);
});
