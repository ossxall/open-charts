import type { ChartEngine } from "./ChartEngine";
import { _resize } from "./_resize";

/**
 * Keeps chart canvases synchronized with their host size and device pixel
 * ratio. The media query is re-armed after each DPR change because it matches
 * the current resolution exactly.
 */
export function _observeResize(engine: ChartEngine): void {
  const resize = (): void => {
    _resize(engine);
    engine.dirty = true;
  };
  const signal = engine._abortController.signal;

  const hasResizeObserver = typeof ResizeObserver !== "undefined";
  if (hasResizeObserver) {
    engine._resizeObserver = new ResizeObserver(resize);
    engine._resizeObserver.observe(engine.rootEl);
  }

  const canWatchDevicePixelRatio =
    typeof window.matchMedia === "function";
  if (canWatchDevicePixelRatio) {
    const watchDevicePixelRatio = (): void => {
      const dpr = window.devicePixelRatio || 1;
      const query = window.matchMedia(`(resolution: ${dpr}dppx)`);
      query.addEventListener(
        "change",
        () => {
          resize();
          watchDevicePixelRatio();
        },
        { once: true, signal },
      );
    };

    watchDevicePixelRatio();
  }

  // ResizeObserver handles element-size changes; the DPR query handles
  // display/zoom changes. Keep window.resize as a fallback when either API
  // is unavailable.
  if (!hasResizeObserver || !canWatchDevicePixelRatio) {
    window.addEventListener("resize", resize, { signal });
  }
}
