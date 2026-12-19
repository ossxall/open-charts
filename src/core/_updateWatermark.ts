import type { ChartEngine } from "./ChartEngine";

/**
 * Synchronizes the watermark content and visibility with chart state.
 */
export function _updateWatermark(engine: ChartEngine): void {
  const { watermark, showWatermark, watermarkAlwaysVisible } = engine.options;
  engine.watermarkDiv.textContent = watermark;
  engine.watermarkDiv.style.right = `${engine.options.priceScaleWidth}px`;
  engine.watermarkDiv.hidden =
    !showWatermark ||
    watermark.length === 0 ||
    (engine.hasData && !watermarkAlwaysVisible);
}
