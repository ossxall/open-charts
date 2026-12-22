import { _visiblePriceRange } from "../core/_visiblePriceRange";
import type { ChartEngine } from "../core/ChartEngine";
import { _renderMarkers } from "./_renderMarkers";

export function _renderMarkersLayer(engine: ChartEngine): void {
  const { lo, hi } = _visiblePriceRange(engine);

  engine.ctxDrawings.clearRect(
    0,
    0,
    engine.cDrawings.width,
    engine.cDrawings.height,
  );

  _renderMarkers(engine, lo, hi);
}
