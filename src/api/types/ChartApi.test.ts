import { expect, test, vi } from "vitest";
import type { ChartEngine } from "../../core/ChartEngine";
import type { AnyChartSeries } from "../../core/types";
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
  const second = { def: { id: "second" } } as unknown as AnyChartSeries;

  engine._series.set("second", second);

  expect(snapshot).toEqual([first]);
  expect(api.getSeriesList()).toHaveLength(2);
});

test("visibility methods use the series lifecycle and handle missing IDs", () => {
  const series: {
    enabled: boolean;
    setVisible: (value: boolean) => void;
  } = {
    enabled: false,
    setVisible: () => {},
  };
  series.setVisible = vi.fn((value: boolean) => {
    series.enabled = value;
  });
  const engine = {
    _series: new Map([["indicator", series]]),
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);

  expect(api.isSeriesVisible("indicator")).toBe(false);
  expect(api.toggleSeries("indicator")).toBe(true);
  expect(series.setVisible).toHaveBeenCalledWith(true);
  expect(api.isSeriesVisible("indicator")).toBe(true);
  expect(api.setSeriesVisible("indicator", false)).toBe(true);
  expect(series.setVisible).toHaveBeenLastCalledWith(false);
  expect(api.isSeriesVisible("indicator")).toBe(false);
  expect(api.toggleSeries("missing")).toBe(false);
  expect(api.setSeriesVisible("missing", true)).toBe(false);
});

test("setMarkers stores a sorted snapshot and invalidates the drawings layer", () => {
  const engine = {
    _markers: [],
    drawingsDirty: false,
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);
  const markers = [
    {
      id: "later",
      time: 20,
      position: "atPrice" as const,
      price: 2,
      shape: "diamond" as const,
      color: "red",
    },
    {
      id: "first",
      time: 10,
      position: "belowBar" as const,
      shape: "arrowUp" as const,
      color: "green",
    },
  ];

  api.setMarkers(markers);
  markers[0]!.time = 5;

  expect(engine._markers.map(({ id }) => id)).toEqual(["first", "later"]);
  expect(engine._markers[1]!.time).toBe(20);
  expect(engine.drawingsDirty).toBe(true);
});

test("setMarkers rejects duplicate IDs and price markers without a price", () => {
  const engine = {
    _markers: [],
    drawingsDirty: false,
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);
  const marker = {
    id: "entry",
    time: 10,
    position: "atPrice" as const,
    shape: "circle" as const,
    color: "green",
  };

  expect(() => api.setMarkers([marker])).toThrow(/Invalid chart marker/);
  expect(() =>
    api.setMarkers([
      { ...marker, position: "aboveBar", id: "same" },
      { ...marker, position: "aboveBar", id: "same" },
    ]),
  ).toThrow(/Invalid chart marker/);
  expect(engine._markers).toEqual([]);
  expect(engine.drawingsDirty).toBe(false);
});

test("clearMarkers removes all markers through the public API", () => {
  const engine = {
    _markers: [{ id: "entry" }],
    drawingsDirty: false,
  } as unknown as ChartEngine;
  const api = new ChartApi(engine);

  api.clearMarkers();

  expect(engine._markers).toEqual([]);
  expect(engine.drawingsDirty).toBe(true);
});
