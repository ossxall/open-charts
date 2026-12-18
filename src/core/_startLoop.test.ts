import { afterEach, expect, test, vi } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import { _requestRender, _startLoop } from "./_startLoop";

afterEach(() => {
  vi.unstubAllGlobals();
});

function createIdleEngine() {
  return {
    _running: false,
    _rendering: false,
    _rafId: 0,
    dirty: false,
    drawingsDirty: false,
    timeAxisDirty: false,
    overlayDirty: false,
    panes: {
      main: { ctx: {} },
      scale: {},
      time: {},
    },
  } as unknown as ChartEngine;
}

test("startLoop schedules an initial frame but does not keep an idle loop", () => {
  const frames: FrameRequestCallback[] = [];
  const requestFrame = vi.fn((callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal("requestAnimationFrame", requestFrame);
  const engine = createIdleEngine();

  _startLoop(engine);
  expect(engine._running).toBe(true);
  expect(requestFrame).toHaveBeenCalledTimes(1);

  frames[0]!(0);

  expect(requestFrame).toHaveBeenCalledTimes(1);
  expect(engine._rafId).toBe(0);
  expect(engine._rendering).toBe(false);
});

test("multiple invalidations coalesce while a frame is pending", () => {
  const requestFrame = vi.fn(() => 1);
  vi.stubGlobal("requestAnimationFrame", requestFrame);
  const engine = createIdleEngine();
  engine._running = true;

  _requestRender(engine);
  _requestRender(engine);

  expect(requestFrame).toHaveBeenCalledTimes(1);
});
