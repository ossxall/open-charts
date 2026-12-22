export function validateTimeline(timeline: readonly number[]): number[] {
  if (!Array.isArray(timeline)) {
    throw new TypeError("Timeline must be an array");
  }
  let previous = Number.NEGATIVE_INFINITY;
  return timeline.map((time, index) => {
    if (!Number.isFinite(time) || time <= previous) {
      throw new RangeError(
        `Timeline must contain strictly increasing finite values (index ${index})`,
      );
    }
    previous = time;
    return time;
  });
}

export function assertSameTimeline(
  actual: readonly number[],
  expected: readonly number[],
  seriesId: string,
): void {
  if (
    actual.length !== expected.length ||
    actual.some((time, index) => time !== expected[index])
  ) {
    throw new RangeError(
      `Candle series '${seriesId}' does not match the chart timeline`,
    );
  }
}
