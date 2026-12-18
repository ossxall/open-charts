import { _visiblePriceRange } from "../core/_visiblePriceRange";
import { _renderMain } from "../render/_renderMain";
import { _renderPriceScale } from "../render/_renderPriceScale";
import { _renderTimeAxis } from "../render/_renderTimeAxis";
import { _renderOverlay } from "../render/_renderOverlay";
import type { ChartEngine } from "./ChartEngine";
import { _renderDrawingModules } from "../render/_renderDrawingModules";

/**
 * Starts chart rendering and schedules its initial frame.
 *
 * Subsequent frames are scheduled only while a layer remains dirty.
 *
 * Render order:
 * 1. Main chart (candles, series, etc.)
 * 2. Drawing modules
 * 3. Time axis
 * 4. Overlay (crosshair, tags, live pulse, etc.)
 *
 * @param engine Chart engine instance.
 */
export function _startLoop(engine: ChartEngine): void {
  engine._running = true;
  _requestRender(engine);
}

/**
 * Schedules one render frame when the engine is active and no frame is
 * already pending. Dirty flags set during rendering are handled at frame end.
 */
export function _requestRender(engine: ChartEngine): void {
  if (!engine._running || engine._rendering || engine._rafId !== 0) return;
  engine._rafId = requestAnimationFrame(() => _renderFrame(engine));
}

function _renderFrame(engine: ChartEngine): void {
  engine._rafId = 0;

  // Stop rendering after pauseLoop() or destruction.
  if (!engine._running) return;

  // A chart can be initialized while its host is hidden or has no layout
  // size yet. Wait for the next resize/show event instead of rendering through
  // an undefined pane.
  if (!engine.panes.main?.ctx || !engine.panes.scale || !engine.panes.time) {
    return;
  }

  engine._rendering = true;
  try {
    // Redraw the main chart when its state has changed.
    // The chart skeleton (background, grid and price scale) is always
    // rendered, even before any historical data is available.
    if (engine.dirty) {
      const { lo, hi } = _visiblePriceRange(engine);

      _renderMain(engine, lo, hi);
      _renderPriceScale(engine, lo, hi);

      engine.dirty = false;

      // Dependent layers must be refreshed after the main chart.
      engine.drawingsDirty = true;
      engine.timeAxisDirty = true;
      engine.overlayDirty = true;
    }

    // Redraw the drawings layer if needed.
    if (engine.drawingsDirty) {
      _renderDrawingModules(engine);

      engine.drawingsDirty = false;
    }

    // Redraw the time axis if needed.
    if (engine.timeAxisDirty) {
      _renderTimeAxis(engine);

      engine.timeAxisDirty = false;
    }

    // Redraw the overlay layer if needed.
    if (engine.overlayDirty) {
      _renderOverlay(engine);

      engine.overlayDirty = false;
    }
  } finally {
    engine._rendering = false;
  }

  // Dirty flags raised during a render are processed in the next frame.
  // The live-price overlay is static between data updates, so live mode alone
  // does not require a perpetual animation loop.
  if (
    engine._running &&
    (engine.dirty ||
      engine.drawingsDirty ||
      engine.timeAxisDirty ||
      engine.overlayDirty)
  ) {
    _requestRender(engine);
  }
}
