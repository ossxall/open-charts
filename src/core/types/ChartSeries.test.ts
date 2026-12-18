import { expect, test, vi } from "vitest";
import type { ChartEngine } from "../ChartEngine";
import { ChartSeries, type SeriesDefinition } from "./ChartSeries";

interface TestBar {
  time: number;
  value: number;
}

function createEngine() {
  const state = {
    emitted: [] as unknown[],
    scrollCalls: 0,
    resetCalls: 0,
    thumbCalls: 0,
  };

  const engine = {
    _primarySeriesId: null,
    hasData: false,
    viewStart: 0,
    viewEnd: 0,
    rightPadBars: 0,
    priceViewport: { auto: true },
    dirty: false,
    overlayDirty: false,
    timeAxisDirty: false,
    timeScale: {
      resetViewport() {
        state.resetCalls += 1;
      },
      scrollToRealTime() {
        state.scrollCalls += 1;
      },
      updateScrollThumb() {
        state.thumbCalls += 1;
      },
    },
    priceScale: {
      updateLayout() {},
    },
    emit(event: unknown) {
      state.emitted.push(event);
    },
  } as unknown as ChartEngine;

  return { engine, state };
}

function createDefinition(
  compute = vi.fn((data: readonly TestBar[]) => [...data]),
  updateIncremental = vi.fn((
    data: readonly TestBar[],
    values: TestBar[],
    isNewBar: boolean,
  ) => {
    const latest = data[data.length - 1];
    if (!latest) return;

    if (isNewBar) {
      values.push(latest);
    } else {
      values[values.length - 1] = latest;
    }
  }),
) {
  return {
    def: {
      id: "test",
      label: "Test",
      color: "white",
      layer: "foreground",
      width: "100%",
      height: "100%",
      params: {},
      compute,
      updateIncremental,
    } as unknown as SeriesDefinition<TestBar, TestBar, Record<string, never>>,
    compute,
    updateIncremental,
  };
}

test("setData([]) clears the series so cursor rewinds cannot leave stale bars", () => {
  const { engine } = createEngine();
  const { def } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 2, value: 20 },
  ]);
  expect(engine.hasData).toBe(true);

  series.setData([]);

  expect(series.data).toEqual([]);
  expect(series.values).toEqual([]);
  expect(engine.hasData).toBe(false);
});

test("upsert incrementally appends and trims the retained window", () => {
  const { engine, state } = createEngine();
  const { def, compute, updateIncremental } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 2, value: 20 },
  ]);
  engine.viewEnd = 2;
  state.scrollCalls = 0;

  expect(series.upsert({ time: 3, value: 30 }, { maxDataPoints: 2 })).toBe(true);

  expect(series.data.map((bar) => bar.time)).toEqual([2, 3]);
  expect(series.values.map((bar) => bar.time)).toEqual([2, 3]);
  expect(compute).toHaveBeenCalledTimes(1);
  expect(updateIncremental).toHaveBeenCalledWith(
    series.data,
    series.values,
    true,
    {},
  );
  expect(state.scrollCalls).toBe(1);
});

test("appendMany updates a retained window and invalidates the chart once", () => {
  const { engine, state } = createEngine();
  const { def, compute, updateIncremental } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 2, value: 20 },
  ]);
  engine.viewEnd = 2;
  state.scrollCalls = 0;
  state.thumbCalls = 0;
  state.emitted.length = 0;
  updateIncremental.mockClear();

  expect(
    series.appendMany(
      [
        { time: 3, value: 30 },
        { time: 4, value: 40 },
      ],
      { maxDataPoints: 3 },
    ),
  ).toBe(true);

  expect(series.data.map((bar) => bar.time)).toEqual([2, 3, 4]);
  expect(series.values.map((bar) => bar.time)).toEqual([2, 3, 4]);
  expect(compute).toHaveBeenCalledTimes(1);
  expect(updateIncremental).toHaveBeenCalledTimes(2);
  expect(state.scrollCalls).toBe(1);
  expect(state.thumbCalls).toBe(1);
  expect(state.emitted).toHaveLength(1);
});

test("appendMany follows the latest bar when live follow is requested", () => {
  const { engine, state } = createEngine();
  const { def } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 2, value: 20 },
    { time: 3, value: 30 },
    { time: 4, value: 40 },
  ]);
  engine.viewStart = 0;
  engine.viewEnd = 2;
  engine.priceViewport.auto = false;
  state.scrollCalls = 0;

  series.appendMany(
    [
      { time: 5, value: 50 },
      { time: 6, value: 60 },
    ],
    { followLatest: true },
  );

  expect(state.scrollCalls).toBe(1);
  expect(engine.priceViewport.auto).toBe(true);
});

test("appendMany follows latest when trimming would evict the visible range", () => {
  const { engine, state } = createEngine();
  const { def } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 2, value: 20 },
    { time: 3, value: 30 },
    { time: 4, value: 40 },
    { time: 5, value: 50 },
    { time: 6, value: 60 },
  ]);
  engine.viewStart = 1;
  engine.viewEnd = 3;
  engine.priceViewport.auto = false;
  state.scrollCalls = 0;

  series.appendMany(
    [
      { time: 7, value: 70 },
      { time: 8, value: 80 },
      { time: 9, value: 90 },
      { time: 10, value: 100 },
    ],
    { maxDataPoints: 6 },
  );

  expect(series.data.map((bar) => bar.time)).toEqual([5, 6, 7, 8, 9, 10]);
  expect(state.scrollCalls).toBe(1);
  expect(engine.priceViewport.auto).toBe(true);
});

test("upsert incrementally replaces the latest bar", () => {
  const { engine } = createEngine();
  const { def, compute, updateIncremental } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 2, value: 20 },
  ]);

  expect(series.upsert({ time: 2, value: 25 })).toBe(true);

  expect(series.data).toEqual([
    { time: 1, value: 10 },
    { time: 2, value: 25 },
  ]);
  expect(series.values.at(-1)?.value).toBe(25);
  expect(compute).toHaveBeenCalledTimes(1);
  expect(updateIncremental).toHaveBeenCalledWith(
    series.data,
    series.values,
    false,
    {},
  );
});

test("upsert recomputes when inserting or revising a historical bar", () => {
  const { engine } = createEngine();
  const { def, compute, updateIncremental } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 3, value: 30 },
  ]);

  series.upsert({ time: 2, value: 20 });
  expect(series.data.map((bar) => bar.time)).toEqual([1, 2, 3]);
  expect(series.values.map((bar) => bar.time)).toEqual([1, 2, 3]);
  expect(compute).toHaveBeenCalledTimes(2);

  series.upsert({ time: 2, value: 22 });
  expect(series.data[1]).toEqual({ time: 2, value: 22 });
  expect(series.values[1]).toEqual({ time: 2, value: 22 });
  expect(compute).toHaveBeenCalledTimes(3);
  expect(updateIncremental).not.toHaveBeenCalled();
});

test("update preserves the latest-bar contract while upsert accepts older bars", () => {
  const { engine } = createEngine();
  const { def } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setData([
    { time: 1, value: 10 },
    { time: 3, value: 30 },
  ]);

  expect(series.update({ time: 2, value: 20 })).toBe(false);
  expect(series.data.map((bar) => bar.time)).toEqual([1, 3]);

  expect(series.upsert({ time: 2, value: 20 })).toBe(true);
  expect(series.data.map((bar) => bar.time)).toEqual([1, 2, 3]);
});

test("upsert does not duplicate values when compute aliases the source data", () => {
  const { engine } = createEngine();
  const { def, updateIncremental } = createDefinition(
    vi.fn((data: readonly TestBar[]) => data as TestBar[]),
  );
  const series = new ChartSeries(engine, def, {});

  series.setData([{ time: 1, value: 10 }]);
  series.upsert({ time: 2, value: 20 });

  expect(series.values).toBe(series.data);
  expect(series.values.map((bar) => bar.time)).toEqual([1, 2]);
  expect(updateIncremental).not.toHaveBeenCalled();
});

test("setVisible invalidates rendering and emits only when visibility changes", () => {
  const { engine, state } = createEngine();
  const { def } = createDefinition();
  const series = new ChartSeries(engine, def, {});

  series.setVisible(false);
  series.setVisible(false);

  expect(series.enabled).toBe(false);
  expect(engine.dirty).toBe(true);
  expect(state.emitted).toEqual([
    expect.objectContaining({
      type: "series:visibility",
      seriesId: def.id,
      visible: false,
    }),
  ]);
});

test("destroy keeps hasData true while another series still has data", () => {
  const { engine, state } = createEngine();
  const { def: firstDef } = createDefinition();
  const { def: secondDef } = createDefinition();
  const first = new ChartSeries(engine, { ...firstDef, id: "first" }, {});
  const second = new ChartSeries(engine, { ...secondDef, id: "second" }, {});
  first.data = [{ time: 1, value: 10 }];
  second.data = [{ time: 1, value: 20 }];
  engine._series = new Map();
  engine._series.set(first.def.id, first);
  engine._series.set(second.def.id, second);
  engine._primarySeriesId = first.def.id;
  engine.hasData = true;

  first.destroy();

  expect(engine.hasData).toBe(true);
  expect(engine._series.get("second")).toBe(second);
  expect(engine._primarySeriesId).toBe(second.def.id);
  expect(state.resetCalls).toBe(0);
});

test("destroy resets the viewport when the last populated series is removed", () => {
  const { engine, state } = createEngine();
  const { def } = createDefinition();
  const series = new ChartSeries(engine, def, {});
  series.data = [{ time: 1, value: 10 }];
  engine._series = new Map();
  engine._series.set(def.id, series);
  engine._primarySeriesId = def.id;
  engine.hasData = true;
  engine.priceViewport.auto = false;

  series.destroy();

  expect(engine.hasData).toBe(false);
  expect(engine._primarySeriesId).toBe(null);
  expect(engine.priceViewport.auto).toBe(true);
  expect(engine.linkedCrosshairIndex).toBe(null);
  expect(state.resetCalls).toBe(1);
});

test("destroying a stale series reference does not remove a replacement with the same id", () => {
  const { engine } = createEngine();
  const { def } = createDefinition();
  const stale = new ChartSeries(engine, def, {});
  const replacement = new ChartSeries(engine, def, {});
  replacement.data = [{ time: 1, value: 20 }];
  engine._series = new Map();
  engine._series.set(def.id, replacement);
  engine.hasData = true;

  stale.destroy();

  expect(engine._series.get(def.id)).toBe(replacement);
  expect(engine.hasData).toBe(true);
});
