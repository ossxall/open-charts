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
