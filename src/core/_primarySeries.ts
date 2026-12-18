import type { AnyChartSeries } from "./types";
import type { ChartEngine } from "./ChartEngine";

/**
 * Returns the explicitly registered primary series.
 *
 * Falling back to insertion order keeps compatibility with lightweight
 * engine fixtures and engines created before a primary ID was assigned.
 */
export function _primarySeries(
  engine: ChartEngine,
): AnyChartSeries | undefined {
  const primaryId = engine._primarySeriesId;
  if (primaryId != null) return engine._series.get(primaryId);
  return engine._series.values().next().value;
}
