import { expect, test } from "vitest";
import type { ChartEngine } from "../core/ChartEngine";
import { ChartTimeScale } from "./types";
import { _resetViewport } from "./_resetViewport";
import { _scrollToRealTime } from "./_scrollToRealTime";

function createEngine(chartW: number, barWidth: number) {
  const engine = {
    hasData: true,
    data: Array.from({ length: 100 }, (_, time) => ({ time })),
    chartW,
    barWidth,
    rightPadBars: 20,
    viewStart: 0,
    viewEnd: 0,
    dirty: false,
    overlayDirty: false,
    timeAxisDirty: false,
    timeScale: {
      clampView() {
        const capacity = Math.max(1, Math.floor(chartW / barWidth));
        engine.viewStart = Math.max(0, engine.viewStart);
        engine.viewEnd = engine.viewStart + capacity;
      },
      updateScrollThumb() {},
    },
  };
  return engine as unknown as ChartEngine & {
    viewStart: number;
    viewEnd: number;
    data: Array<{ time: number }>;
  };
}

test.each([
  ["scrollToRealTime", _scrollToRealTime],
  ["resetViewport", _resetViewport],
])("%s keeps the latest bar visible when zoomed in", (_name, updateViewport) => {
  const engine = createEngine(80, 20);

  updateViewport(engine);

  expect(engine.viewStart).toBeLessThan(engine.data.length);
  expect(engine.viewEnd).toBeGreaterThan(engine.data.length - 1);
});

test("setViewport applies a linked chart's visible range and zoom", () => {
  const emitted: unknown[] = [];
  const engine = {
    hasData: true,
    data: Array.from({ length: 100 }, (_, time) => ({ time })),
    chartW: 100,
    barWidth: 8,
    rightPadBars: 20,
    viewStart: 0,
    viewEnd: 10,
    dirty: false,
    overlayDirty: false,
    timeAxisDirty: false,
    options: { minBarWidth: 1, maxBarWidth: 40 },
    emitTimeViewportChanged() {
      emitted.push({
        viewStart: engine.viewStart,
        viewEnd: engine.viewEnd,
        barWidth: engine.barWidth,
      });
    },
  };
  const timeScale = new ChartTimeScale(engine as unknown as ChartEngine);
  timeScale.updateScrollThumb = () => {};
  Object.assign(engine, { timeScale });

  timeScale.setViewport({
    viewStart: 20,
    viewEnd: 30,
    barWidth: 10,
  });

  expect(engine.viewStart).toBe(20);
  expect(engine.viewEnd).toBe(30);
  expect(engine.barWidth).toBe(10);
  expect(engine.dirty).toBe(true);
  expect(emitted).toHaveLength(1);
});

test("setCrosshairIndex invalidates the linked chart overlay", () => {
  const engine = {
    linkedCrosshairIndex: null as number | null,
    overlayDirty: false,
    timeAxisDirty: false,
  };
  const timeScale = new ChartTimeScale(engine as unknown as ChartEngine);

  timeScale.setCrosshairIndex(42);

  expect(engine.linkedCrosshairIndex).toBe(42);
  expect(engine.overlayDirty).toBe(true);
  expect(engine.timeAxisDirty).toBe(true);
});
