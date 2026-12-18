import type { ChartEngine } from "./ChartEngine";
import { _primarySeries } from "./_primarySeries";

/**
 * Verifies that every populated series uses the primary series' ordered
 * timestamp sequence.
 *
 * Empty secondary series are allowed while they are being initialized.
 * The primary series must be populated whenever any secondary series has data.
 */
export function _assertSeriesTimeAlignment(engine: ChartEngine): void {
  const series = [...engine._series.values()];
  const primary = _primarySeries(engine);
  if (!primary) return;

  const populatedSeries = series.filter((entry) => entry.data.length > 0);
  if (populatedSeries.length === 0) return;

  if (primary.data.length === 0) {
    const populated = populatedSeries[0]!;
    throw new RangeError(
      `Primary series "${primary.def.id}" has no data, but series "${populated.def.id}" does`,
    );
  }

  _assertStrictlyIncreasingTimestamps(primary.def.id, primary.data);

  for (const entry of series) {
    if (entry === primary) continue;
    if (entry.data.length === 0) continue;

    _assertStrictlyIncreasingTimestamps(entry.def.id, entry.data);

    if (entry.data.length !== primary.data.length) {
      throw new RangeError(
        `Series "${entry.def.id}" has ${entry.data.length} timestamps; primary series "${primary.def.id}" has ${primary.data.length}`,
      );
    }

    for (let index = 0; index < primary.data.length; index++) {
      const expected = primary.data[index]!.time;
      const actual = entry.data[index]!.time;
      if (actual !== expected) {
        throw new RangeError(
          `Series "${entry.def.id}" timestamp at index ${index} (${actual}) does not match primary series "${primary.def.id}" (${expected})`,
        );
      }
    }
  }
}

function _assertStrictlyIncreasingTimestamps(
  seriesId: string,
  data: readonly { time: number }[],
): void {
  let previous = Number.NEGATIVE_INFINITY;

  for (let index = 0; index < data.length; index++) {
    const time: unknown = data[index]?.time;
    if (typeof time !== "number" || !Number.isFinite(time)) {
      throw new RangeError(
        `Series "${seriesId}" has an invalid timestamp at index ${index}`,
      );
    }
    if (time <= previous) {
      throw new RangeError(
        `Series "${seriesId}" timestamps must be strictly increasing (index ${index})`,
      );
    }
    previous = time;
  }
}
