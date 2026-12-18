import { afterEach, expect, test, vi } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import { _observeResize } from "./_observeResize";
import { _resize } from "./_resize";

vi.mock("./_resize", () => ({
  _resize: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test("observes the chart host and re-arms the DPR watcher after a change", () => {
  let resizeCallback: ResizeObserverCallback | undefined;
  const observedTargets: Element[] = [];
  class TestResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizeCallback = callback;
    }

    observe(target: Element): void {
      observedTargets.push(target);
    }

    disconnect(): void {}

    unobserve(): void {}
  }

  const dprListeners: Array<() => void> = [];
  const matchMedia = vi.fn(() => ({
    addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
      dprListeners.push(listener as () => void);
    },
  }));
  vi.stubGlobal("ResizeObserver", TestResizeObserver);
  vi.stubGlobal("window", {
    devicePixelRatio: 2,
    matchMedia,
    addEventListener: vi.fn(),
  });

  const host = {} as HTMLElement;
  const engine = {
    area: host,
    rootEl: host,
    _abortController: new AbortController(),
    _resizeObserver: null,
    dirty: false,
  } as unknown as ChartEngine;

  _observeResize(engine);

  expect(observedTargets).toEqual([host]);
  expect(matchMedia).toHaveBeenCalledWith("(resolution: 2dppx)");
  expect(resizeCallback).toBeDefined();

  resizeCallback!([], {} as ResizeObserver);
  expect(_resize).toHaveBeenCalledTimes(1);
  expect(engine.dirty).toBe(true);

  dprListeners[0]!();
  expect(_resize).toHaveBeenCalledTimes(2);
  expect(matchMedia).toHaveBeenCalledTimes(2);
});

test("falls back to window resize when ResizeObserver is unavailable", () => {
  const addEventListener = vi.fn();
  vi.stubGlobal("ResizeObserver", undefined);
  vi.stubGlobal("window", {
    devicePixelRatio: 1,
    addEventListener,
  });

  _observeResize({
    area: {} as HTMLElement,
    _abortController: new AbortController(),
    _resizeObserver: null,
    dirty: false,
  } as unknown as ChartEngine);

  expect(addEventListener).toHaveBeenCalledWith(
    "resize",
    expect.any(Function),
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
});
