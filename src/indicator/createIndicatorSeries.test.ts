import { expect, test, vi } from "vitest";
import { createIndicatorSeries, type IndicatorPoint } from "./createIndicatorSeries";

const rows: IndicatorPoint[] = [
  { time: 1, value: null },
  { time: 2, value: -2 },
  { time: 3, value: 4 },
  { time: 4, value: Number.NaN },
];

test("creates a scalar indicator with finite range and null gaps", () => {
  const series = createIndicatorSeries({
    id: "sample",
    label: "Sample",
    color: "#22c55e",
  });

  expect(series.compute(rows, {})).toEqual(rows);
  expect(series.valueRange?.(rows, rows, 0, rows.length, {})).toEqual({
    lo: -2,
    hi: 4,
  });
  expect(series.priceTags(rows, rows)).toEqual([
    { value: 4, color: "#22c55e", label: "" },
  ]);
  expect(series.tooltipRow(rows, 0)).toBeNull();
  expect(series.tooltipRow(rows, 2)).toEqual({
    label: "Sample",
    value: "4",
    color: "#22c55e",
  });
});

test("includes the configured baseline in bar and area ranges", () => {
  const bars = createIndicatorSeries({
    id: "bars",
    label: "Bars",
    color: "#22c55e",
    visual: { kind: "bars", baseValue: 10 },
  });
  expect(bars.valueRange?.(rows, rows, 1, 3, {})).toEqual({
    lo: -2,
    hi: 10,
  });
});

test("rejects paired fills that cannot be rendered by a single scalar series", () => {
  expect(() =>
    createIndicatorSeries({
      id: "area",
      label: "Area",
      color: "#22c55e",
      visual: { kind: "area", fillBetween: "lower" },
    }),
  ).toThrow(/fillBetween/);
});

test("breaks line segments at null and non-finite output values", () => {
  const gapRows: IndicatorPoint[] = [
    { time: 1, value: -2 },
    { time: 2, value: null },
    { time: 3, value: 4 },
    { time: 4, value: Number.NaN },
  ];
  const series = createIndicatorSeries({
    id: "sample",
    label: "Sample",
    color: "#22c55e",
  });
  const ctx = {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
  const engine = {
    viewStart: 0,
    viewEnd: gapRows.length,
    barWidth: 7,
    utils: {
      xOf: (index: number) => index * 10,
      yOf: (value: number) => value * -1,
    },
  };
  series.render(
    ctx,
    { h: 100 } as never,
    engine as never,
    gapRows,
    gapRows,
    {},
    -2,
    4,
  );

  expect(ctx.moveTo).toHaveBeenCalledTimes(2);
  expect(ctx.lineTo).toHaveBeenCalledTimes(0);
});
