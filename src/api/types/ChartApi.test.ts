import { expect, test, vi } from "vitest";
import type { ChartEngine } from "../../core/ChartEngine";
import { ChartApi } from "./ChartApi";

test("removeSeries delegates removal to the series lifecycle", () => {
  const destroy = vi.fn();
  const engine = {
    _series: new Map([["indicator", { destroy }]]),
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);

  expect(api.removeSeries("indicator")).toBe(true);
  expect(destroy).toHaveBeenCalledOnce();
});

test("removeSeries returns false when the id is not registered", () => {
  const engine = {
    _series: new Map(),
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);

  expect(api.removeSeries("missing")).toBe(false);
});

test("getSeries returns the matching series or null", () => {
  const series = { def: { id: "indicator" } };
  const engine = {
    _series: new Map([["indicator", series]]),
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);

  expect(api.getSeries("indicator")).toBe(series);
  expect(api.getSeries("missing")).toBeNull();
});

test("getSeriesList returns a snapshot of the registry", () => {
  const first = { def: { id: "first" } };
  const engine = {
    _series: new Map([["first", first]]),
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);
  const snapshot = api.getSeriesList();

  engine._series.set("second", { def: { id: "second" } });

  expect(snapshot).toEqual([first]);
  expect(api.getSeriesList()).toHaveLength(2);
});
