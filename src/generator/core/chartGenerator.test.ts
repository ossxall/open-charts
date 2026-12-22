import { expect, test } from "vitest";

import { ChartGenerator } from "../index";

test("creates a deterministic snapshot without mutating scalar input", () => {
  const source = [10, Number.NaN, 30];
  const generator = new ChartGenerator();
  generator
    .createChart({ id: "indicator", timeline: [100, 200, 300] })
    .line(source, { id: "line", color: "orange" });

  const first = generator.build();
  const second = generator.update();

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

test("build requires an explicit timeline for charts without candles", () => {
  const generator = new ChartGenerator();
  generator.createChart().line([1, 2]);

  expect(() => generator.build()).toThrow(
    /Charts without candles require an explicit timeline/,
  );
});

test("snapshots candle data without retaining mutable input objects", () => {
  const source = [
    { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 },
  ];
  const generator = new ChartGenerator();
  generator.createChart().candles(source);
  source[0]!.close = 1000;

  expect(generator.update().charts[0]?.series[0]).toMatchObject({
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

  expect(generator.update().charts[0]?.series[0]).toMatchObject({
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

  const first = generator.update();
  const second = generator.update();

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

  const series = generator.update().charts[0]?.series;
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

  expect(() => generator.update()).toThrow(/match the primitive timeline/);
});

test("rejects data that does not align with the chart timeline", () => {
  const generator = new ChartGenerator();
  generator
    .createChart({ timeline: [100, 200] })
    .line([1], { id: "short-series" });

  expect(() => generator.update()).toThrow(/expected 2 for its timeline/);
});
