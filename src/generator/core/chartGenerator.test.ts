import { expect, test } from "vitest";

import { ChartGenerator } from "../index";

test("creates a deterministic snapshot without mutating scalar input", () => {
  const source = [10, Number.NaN, 30];
  const generator = new ChartGenerator();
  generator
    .createChart({ id: "indicator", timeline: [100, 200, 300] })
    .line(source, { id: "line", color: "orange" });

  const first = generator.build();
  const second = generator.build();

  expect(source[0]).toBe(10);
  expect(source[1]).toBeNaN();
  expect(source[2]).toBe(30);
  expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  expect(first.charts[0]?.series[0]).toMatchObject({
    type: "line",
    data: [
      { time: 100, value: 10 },
      { time: 200, value: null },
      { time: 300, value: 30 },
    ],
  });
});

test("build rejects series that do not match the chart timeline", () => {
  const generator = new ChartGenerator();
  generator
    .createChart({ timeline: [100, 200] })
    .line([1], { id: "short-series" });

  expect(() => generator.build()).toThrow(/expected 2 for its timeline/);
});

test("build requires an explicit timeline for charts without OHLC data", () => {
  const generator = new ChartGenerator();
  generator.createChart().line([1, 2]);

  expect(() => generator.build()).toThrow(
    /Charts without OHLC data require an explicit timeline/,
  );
});

test("snapshots candle data without retaining mutable input objects", () => {
  const source = [
    { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 },
  ];
  const generator = new ChartGenerator();
  generator.createChart().candles(source);
  source[0]!.close = 1000;

  expect(generator.build().charts[0]?.series[0]).toMatchObject({
    type: "candles",
    data: [{ time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 }],
  });
});

test("serializes custom drawing commands in time/value coordinates", () => {
  const generator = new ChartGenerator();
  generator.createChart({ timeline: [100, 200] }).custom(
    [1, 2],
    { id: "custom-line" },
    (context) => {
      context.line([
        { time: context.times[0]!, value: context.data[0] ?? 0 },
        { time: context.times[1]!, value: context.data[1] ?? 0 },
      ]);
    },
  );

  expect(generator.build().charts[0]?.series[0]).toMatchObject({
    type: "custom",
    commands: [
      {
        type: "line",
        points: [
          { time: 100, value: 1 },
          { time: 200, value: 2 },
        ],
      },
    ],
  });
});

test("serializes bands and converts non-finite boundary values to gaps", () => {
  const upper = [12, Number.NaN, 15];
  const lower = [8, 9, 10];
  const generator = new ChartGenerator();
  generator
    .createChart({ timeline: [100, 200, 300] })
    .band(upper, lower, {
      id: "bollinger",
      color: "purple",
      fillOpacity: 0.35,
    });

  expect(generator.build().charts[0]?.series[0]).toMatchObject({
    type: "band",
    id: "bollinger",
    color: "purple",
    fillOpacity: 0.35,
    data: [
      { time: 100, upper: 12, lower: 8 },
      { time: 200, upper: null, lower: 9 },
      { time: 300, upper: 15, lower: 10 },
    ],
  });
  expect(upper[1]).toBeNaN();
});

test("serializes range and edge-anchored volume and delta profiles", () => {
  const bins = [
    { low: 100, high: 101, value: 12 },
    { low: 101, high: 102, value: 20 },
  ];
  const generator = new ChartGenerator();
  generator
    .createChart({ timeline: [100, 200, 300] })
    .profile(
      [
        {
          id: "window-1",
          metric: "volume",
          placement: { type: "range", startTime: 100, endTime: 200 },
          bins,
        },
        {
          id: "right-delta",
          metric: "delta",
          placement: { type: "edge", side: "right" },
          bins: [
            { low: 100, high: 101, value: -4 },
            { low: 101, high: 102, value: 8 },
          ],
        },
      ],
      { id: "profiles", maxWidth: 120 },
    );
  bins[0]!.value = 999;

  expect(generator.build().charts[0]?.series[0]).toMatchObject({
    type: "profile",
    id: "profiles",
    maxWidth: 120,
    profiles: [
      {
        id: "window-1",
        metric: "volume",
        placement: {
          type: "range",
          startTime: 100,
          endTime: 200,
          align: "left",
        },
        bins: [
          { low: 100, high: 101, value: 12 },
          { low: 101, high: 102, value: 20 },
        ],
      },
      {
        id: "right-delta",
        metric: "delta",
        placement: { type: "edge", side: "right" },
        bins: [
          { low: 100, high: 101, value: -4 },
          { low: 101, high: 102, value: 8 },
        ],
      },
    ],
    data: [{ time: 100 }, { time: 200 }, { time: 300 }],
  });
});

test("serializes price and time reference lines with validated options", () => {
  const generator = new ChartGenerator();
  generator
    .createChart({ timeline: [100, 200, 300] })
    .priceLine(105, {
      id: "resistance",
      label: "Resistance",
      color: "#ef5350",
      lineWidth: 2,
      lineStyle: "dashed",
      axisLabel: false,
    })
    .timeLine(150, {
      id: "session-open",
      label: "Session open",
      lineStyle: "dotted",
    });

  expect(generator.build().charts[0]?.series).toEqual([
    {
      type: "priceLine",
      id: "resistance",
      label: "Resistance",
      text: "Resistance",
      color: "#ef5350",
      layer: "foreground",
      price: 105,
      lineWidth: 2,
      lineStyle: "dashed",
      axisLabel: false,
      data: [{ time: 100 }, { time: 200 }, { time: 300 }],
    },
    {
      type: "timeLine",
      id: "session-open",
      label: "Session open",
      text: "Session open",
      color: "#9ca3af",
      layer: "foreground",
      time: 150,
      lineWidth: 1,
      lineStyle: "dotted",
      data: [{ time: 100 }, { time: 200 }, { time: 300 }],
    },
  ]);
});

test("rejects invalid reference line coordinates and styles", () => {
  const invalidPrice = new ChartGenerator();
  invalidPrice
    .createChart({ timeline: [100] })
    .priceLine(Number.NaN, { id: "invalid-price" });
  expect(() => invalidPrice.build()).toThrow(/coordinate must be finite/);

  const invalidStyle = new ChartGenerator();
  invalidStyle.createChart({ timeline: [100] }).timeLine(100, {
    id: "invalid-style",
    lineStyle: "wavy" as "solid",
  });
  expect(() => invalidStyle.build()).toThrow(/Unsupported reference line style/);
});

test("rejects invalid profile ranges, bins, and volume values", () => {
  const invalidRange = new ChartGenerator();
  invalidRange.createChart({ timeline: [100, 200] }).profile([
    {
      placement: { type: "range", startTime: 200, endTime: 100 },
      bins: [{ low: 1, high: 2, value: 3 }],
    },
  ]);
  expect(() => invalidRange.build()).toThrow(/startTime before endTime/);

  const negativeVolume = new ChartGenerator();
  negativeVolume.createChart({ timeline: [100] }).profile([
    {
      placement: { type: "edge" },
      bins: [{ low: 1, high: 2, value: -1 }],
    },
  ]);
  expect(() => negativeVolume.build()).toThrow(/cannot contain negative values/);

  const overlappingBins = new ChartGenerator();
  overlappingBins.createChart({ timeline: [100] }).profile([
    {
      placement: { type: "edge" },
      bins: [
        { low: 1, high: 3, value: 2 },
        { low: 2, high: 4, value: 3 },
      ],
    },
  ]);
  expect(() => overlappingBins.build()).toThrow(/must not overlap/);
});

test("OHLC bars can overlay candles on the same timeline", () => {
  const candles = [
    { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 },
  ];
  const bars = [
    { time: 100, open: 20, high: 23, low: 19, close: 22, volume: 7 },
  ];
  const generator = new ChartGenerator();
  generator
    .createChart()
    .candles(candles, { id: "candles" })
    .bars(bars, { id: "other-symbol", bullColor: "blue" });

  expect(generator.build().charts[0]?.series.map((series) => series.type)).toEqual([
    "candles",
    "bars",
  ]);
});

test("serializes extended lines, filled rectangles, and full-height time ranges", () => {
  const generator = new ChartGenerator();
  generator.createChart({ timeline: [100, 200, 300] }).custom(
    [null, null, null],
    { id: "drawings", layer: "background" },
    (context) => {
      context.line(
        [
          { time: 100, value: 10 },
          { time: 200, value: 12 },
        ],
        { extend: "right" },
      );
      context.rectangle({
        startTime: 100,
        endTime: 200,
        topValue: 12,
        bottomValue: 10,
        color: "#123456",
        fillOpacity: 0.25,
      });
      context.timeRange({
        startTime: 125,
        endTime: 275,
        color: "#abcdef",
        opacity: 0.1,
      });
    },
  );

  expect(generator.build().charts[0]?.series[0]).toMatchObject({
    type: "custom",
    commands: [
      { type: "line", extend: "right" },
      {
        type: "rectangle",
        startTime: 100,
        endTime: 200,
        topValue: 12,
        bottomValue: 10,
        fillOpacity: 0.25,
      },
      {
        type: "timeRange",
        startTime: 125,
        endTime: 275,
        opacity: 0.1,
      },
    ],
  });
});

test("rejects malformed band and custom drawing options", () => {
  const shortBand = new ChartGenerator();
  shortBand
    .createChart({ timeline: [100, 200] })
    .band([10], [5, 6], { id: "short-band" });
  expect(() => shortBand.build()).toThrow(/upper and lower values matching/);

  const invalidRange = new ChartGenerator();
  invalidRange.createChart({ timeline: [100, 200] }).custom(
    [null, null],
    { id: "invalid-range" },
    (context) => {
      context.timeRange({ startTime: 200, endTime: 100 });
    },
  );
  expect(() => invalidRange.build()).toThrow(/startTime before endTime/);
});

test("rejects unsupported custom line extension modes", () => {
  const generator = new ChartGenerator();
  generator.createChart({ timeline: [100, 200] }).custom(
    [null, null],
    { id: "invalid-extension" },
    (context) => {
      context.line(
        [
          { time: 100, value: 10 },
          { time: 200, value: 12 },
        ],
        { extend: "sideways" as "right" },
      );
    },
  );

  expect(() => generator.build()).toThrow(
    /extend must be left, right, or both/,
  );
});

test("serializes point colors and annotations from a histogram visual callback", () => {
  const generator = new ChartGenerator();
  const chart = generator.createChart({
    id: "macd",
    timeline: [100, 200, 300],
  });
  chart.histogram(
    [-1, 0.5, 1],
    { id: "histogram", color: "purple", negativeColor: "#ef5350" },
    (context) => {
      expect(context.indexOfTime(200)).toBe(1);
      context.colorAt(200, "yellow");
      context.marker({
        time: 300,
        value: 1,
        shape: "diamond",
        color: "#26a69a",
        label: "Rising",
      });
      context.label({
        time: 100,
        value: -1,
        text: "Low",
        color: "white",
      });
    },
  );

  const first = generator.build();
  const second = generator.build();

  expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  expect(first.charts[0]?.series[0]).toMatchObject({
    type: "histogram",
    visual: {
      pointColors: [{ time: 200, color: "yellow" }],
      annotations: [
        {
          type: "marker",
          time: 300,
          value: 1,
          shape: "diamond",
          color: "#26a69a",
          label: "Rising",
        },
        {
          type: "label",
          time: 100,
          value: -1,
          text: "Low",
          color: "white",
        },
      ],
    },
  });
});

test("visual callbacks work for candles, scalar primitives, and custom series", () => {
  const generator = new ChartGenerator();
  const chart = generator.createChart({ timeline: [100, 200] });
  const candles = [
    { time: 100, open: 1, high: 2, low: 0, close: 1.5, volume: 10 },
    { time: 200, open: 1.5, high: 3, low: 1, close: 2.5, volume: 20 },
  ];

  chart.candles(candles, { id: "candles" }, (context) => {
    expect(context.data[1]?.close).toBe(2.5);
    context.colorAt(200, "yellow");
    context.marker({ time: 100, value: 2, color: "white" });
  });
  chart.line([1, 2], { id: "line" }, (context) => {
    context.colorAt(context.times[0]!, "orange");
  });
  chart.step([1, 2], { id: "step" }, (context) => {
    context.colorAt(200, "orange");
  });
  chart.dots([1, 2], { id: "dots" }, (context) => {
    context.colorAt(200, "orange");
  });
  chart.area([1, 2], { id: "area" }, (context) => {
    context.colorAt(200, "orange");
  });
  chart.custom([1, 2], { id: "custom" }, (context) => {
    context.colorAt(200, "orange");
    context.line([
      { time: 100, value: 1 },
      { time: 200, value: 2 },
    ]);
  });

  const series = generator.build().charts[0]?.series;
  expect(series?.map((item) => item.visual?.pointColors[0]?.time)).toEqual([
    200,
    100,
    200,
    200,
    200,
    200,
  ]);
});

test("rejects visual overrides outside the primitive timeline", () => {
  const generator = new ChartGenerator();
  generator
    .createChart({ timeline: [100, 200] })
    .histogram([1, 2], {}, (context) => {
      context.colorAt(300, "yellow");
    });

  expect(() => generator.build()).toThrow(/match the primitive timeline/);
});

test("rejects data that does not align with the chart timeline", () => {
  const generator = new ChartGenerator();
  generator
    .createChart({ timeline: [100, 200] })
    .line([1], { id: "short-series" });

  expect(() => generator.build()).toThrow(/expected 2 for its timeline/);
});
