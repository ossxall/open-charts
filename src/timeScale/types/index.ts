import { _clampView } from "../../timeScale/_clampView";
import { _resetViewport } from "../../timeScale/_resetViewport";
import type { ChartEngine } from "../../core/ChartEngine";
import { _updateScrollThumb } from "../_updateScrollThumb";
import { _scrollToRealTime } from "../_scrollToRealTime";
import type { TimeViewport } from "../../core/types/ChartEvent";

/**
 * Utils API exposed by the chart engine.
 */
export class ChartTimeScale {
  constructor(private readonly engine: ChartEngine) {}

  /**
   * Clamps the current viewport to a valid visible range.
   *
   * This function should be called whenever the viewport may become
   * invalid, such as after panning, zooming, resizing the chart,
   * or modifying the visible range.
   *
   * The function preserves the current viewport position whenever
   * possible while ensuring that:
   *
   * - `viewEnd` never moves outside the available data range.
   * - The visible capacity matches the current chart width and bar width.
   * - `viewStart` is recomputed from the clamped `viewEnd`.
   *
   * Unlike `_resetViewport()`, this function does not choose a new
   * viewport location. It only corrects an existing viewport so that
   * it remains valid.
   */
  public clampView(): void {
    _clampView(this.engine);
    this.engine.emitTimeViewportChanged();
  }

  /**
   * Resets the viewport to the default position.
   *
   * This function is typically called after loading a new dataset or
   * whenever the chart should display the most recent bars.
   *
   * The viewport is positioned at the end of the available data, then
   * clamped to ensure it satisfies the current chart constraints.
   */
  public resetViewport(): void {
    _resetViewport(this.engine);
    this.engine.emitTimeViewportChanged();
  }

  /**
   * Synchronizes the scrollbar thumb with the current viewport.
   *
   * The thumb position and size are derived from the logical visible
   * range (`viewStart` / `viewEnd`) and the total logical range
   * (`data.length + rightPadBars`).
   *
   * This function should be called whenever any value that affects the
   * viewport or the scrollbar geometry changes, including:
   *
   * - After panning the chart.
   * - After zooming (mouse wheel or pinch).
   * - After resetting or fitting the viewport.
   * - After loading or replacing the dataset.
   * - After adding or removing bars.
   * - After changing the right-side padding.
   * - After resizing the chart (the scrollbar width changes).
   */
  public updateScrollThumb(): void {
    _updateScrollThumb(this.engine);
  }

  /**
   * Scrolls the viewport to the latest available bar.
   *
   * The latest candle is positioned using the configured right-side
   * padding so new incoming bars remain visible.
   */
  public scrollToRealTime(): void {
    _scrollToRealTime(this.engine);
    this.engine.emitTimeViewportChanged();
  }

  /**
   * Applies another chart's logical time viewport to this chart.
   * The right edge is preserved if this chart has a different plot width.
   */
  public setViewport(viewport: TimeViewport): void {
    if (
      !Number.isSafeInteger(viewport.viewStart) ||
      !Number.isSafeInteger(viewport.viewEnd) ||
      !Number.isFinite(viewport.barWidth)
    ) {
      return;
    }
    const minBarWidth = this.engine.options.minBarWidth;
    const maxBarWidth = this.engine.options.maxBarWidth;
    this.engine.barWidth = Math.max(
      minBarWidth,
      Math.min(maxBarWidth, viewport.barWidth),
    );
    const capacity = Math.max(
      1,
      Math.floor(this.engine.chartW / this.engine.barWidth),
    );
    this.engine.viewEnd = viewport.viewEnd;
    this.engine.viewStart = viewport.viewEnd - capacity;
    this.clampView();
    this.updateScrollThumb();
    this.engine.dirty = true;
    this.engine.overlayDirty = true;
    this.engine.timeAxisDirty = true;
  }

  /**
   * Sets a time cursor supplied by another chart in a linked chart group.
   * The local pointer continues to take precedence while over this chart.
   */
  public setCrosshairIndex(index: number | null): void {
    this.engine.linkedCrosshairIndex =
      index !== null && Number.isSafeInteger(index) ? index : null;
    this.engine.overlayDirty = true;
    this.engine.timeAxisDirty = true;
  }
}
