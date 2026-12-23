import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { ChartEngine } from "../../core/ChartEngine";
import type { ChartEvent, SeriesDefinition } from "../../core/types";
import { ChartGenerator } from "../core/ChartGenerator";
import { ChartClient } from "./ChartClient";

const { createChartMock } = vi.hoisted(() => ({
  createChartMock: vi.fn(),
}));

vi.mock("../../core/createChart", () => ({
  createChart: createChartMock,
}));

interface FakeSeries {
  data: readonly unknown[];
  setData(data: readonly unknown[]): void;
}

interface FakeHost {
  className: string;
  dataset: Record<string, string>;
  parent: FakeContainer | null;
  remove(): void;
}

interface FakeContainer {
  children: FakeHost[];
  append(host: FakeHost): void;
  replaceChildren(): void;
}

let hosts: FakeHost[] = [];

beforeEach(() => {
  hosts = [];
  createChartMock.mockReset();
  createChartMock.mockImplementation(() => createFakeEngine());
  vi.stubGlobal("window", {
    document: {
      createElement: vi.fn(() => createFakeHost(hosts)),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("mount creates a chart engine and loads its initial series data", () => {
  const client = new ChartClient();
  const container = createFakeContainer();

  client.mount(container as unknown as HTMLElement, candleDocument());

  expect(createChartMock).toHaveBeenCalledOnce();
  expect(container.children).toHaveLength(1);
  expect(container.children[0]?.dataset.chartId).toBe("market");

  const engine = engineAt(0);
  expect(engine.api.addSeries).toHaveBeenCalledOnce();
  expect(engine.api.assertSeriesTimeAlignment).toHaveBeenCalledOnce();
  expect(seriesAt(engine, "series").data).toEqual([
    { time: 100, open: 9, high: 12, low: 8, close: 10, volume: 12 },
  ]);
});

test("mount accepts band, OHLC bar, and custom drawing series", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  const generator = new ChartGenerator();
  generator
    .createChart({ id: "features", timeline: [100, 200] })
    .band([12, 14], [8, 9], { id: "band" })
    .bars(
      [
        { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 },
        { time: 200, open: 11, high: 14, low: 10, close: 13, volume: 7 },
      ],
      { id: "bars" },
    )
    .custom([null, null], { id: "drawings", layer: "background" }, (context) => {
      context.timeRange({ startTime: 100, endTime: 200, color: "blue" });
      context.rectangle({
        startTime: 100,
        endTime: 200,
        topValue: 12,
        bottomValue: 10,
      });
    });

  client.mount(
    container as unknown as HTMLElement,
    generator.build(),
  );

  const engine = engineAt(0);
  expect(engine.api.addSeries).toHaveBeenCalledTimes(3);
  expect(seriesAt(engine, "band").data).toEqual([
    { time: 100, upper: 12, lower: 8 },
    { time: 200, upper: 14, lower: 9 },
  ]);
  expect(seriesAt(engine, "bars").data).toEqual([
    { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 },
    { time: 200, open: 11, high: 14, low: 10, close: 13, volume: 7 },
  ]);
  expect(seriesAt(engine, "drawings").data).toEqual([
    { time: 100, value: null },
    { time: 200, value: null },
  ]);
});

test("renders and updates reference lines without affecting auto-range", () => {
  const createDocument = (price: number, time: number) => {
    const generator = new ChartGenerator();
    generator
      .createChart({ id: "references", timeline: [100, 200] })
      .priceLine(price, {
        id: "price",
        label: "Support",
        lineStyle: "dashed",
      })
      .timeLine(time, {
        id: "time",
        label: "Event",
        lineStyle: "dotted",
      });
    return generator.build();
  };
  const client = new ChartClient();
  const container = createFakeContainer();
  client.mount(container as unknown as HTMLElement, createDocument(10, 150));

  const engine = engineAt(0);
  const pane = { w: 100, h: 100 } as never;
  const priceLine = engine.definitions.get("price") as SeriesDefinition<
    { time: number },
    { time: number },
    Record<string, never>
  >;
  const priceData = seriesAt(engine, "price").data as { time: number }[];
  const priceContext = createFakeCanvasContext();
  priceLine.render(
    priceContext,
    pane,
    engine,
    priceData,
    priceData,
    {},
    0,
    20,
  );
  expect(priceContext.moveTo).toHaveBeenCalledWith(0, 50);
  expect(priceContext.lineTo).toHaveBeenCalledWith(100, 50);
  expect(priceContext.setLineDash).toHaveBeenCalledWith([6, 4]);
  expect(priceLine.priceTags(priceData, priceData)).toEqual([
    { value: 10, color: "#9ca3af", label: "", drawLine: false },
  ]);
  expect(priceLine.valueRange).toBeUndefined();

  const timeLine = engine.definitions.get("time") as SeriesDefinition<
    { time: number },
    { time: number },
    Record<string, never>
  >;
  const timeData = seriesAt(engine, "time").data as { time: number }[];
  const timeContext = createFakeCanvasContext();
  timeLine.render(
    timeContext,
    pane,
    engine,
    timeData,
    timeData,
    {},
    0,
    20,
  );
  expect(timeContext.moveTo).toHaveBeenCalledWith(15, 0);
  expect(timeContext.lineTo).toHaveBeenCalledWith(15, 100);
  expect(timeContext.setLineDash).toHaveBeenCalledWith([1, 2]);

  client.update(createDocument(12, 200));
  const updatedContext = createFakeCanvasContext();
  const updatedData = seriesAt(engine, "price").data as { time: number }[];
  expect(priceLine.priceTags(updatedData, updatedData)[0]?.value).toBe(12);
  priceLine.render(
    updatedContext,
    pane,
    engine,
    updatedData,
    updatedData,
    {},
    0,
    20,
  );
  expect(createChartMock).toHaveBeenCalledOnce();
  expect(updatedContext.moveTo).toHaveBeenCalledWith(0, 40);
});

test("renders range volume profiles and signed delta profiles at the pane edge", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  const generator = new ChartGenerator();
  generator
    .createChart({ id: "profile-chart", timeline: [100, 200] })
    .profile(
      [
        {
          id: "range-volume",
          metric: "volume",
          placement: { type: "range", startTime: 100, endTime: 200 },
          bins: [
            { low: 9, high: 10, value: 5 },
            { low: 10, high: 11, value: 10 },
          ],
        },
        {
          id: "edge-delta",
          metric: "delta",
          placement: { type: "edge", side: "right" },
          bins: [
            { low: 9, high: 10, value: -2 },
            { low: 10, high: 11, value: 1 },
          ],
        },
      ],
      { id: "profiles", maxWidth: 40 },
    );

  client.mount(container as unknown as HTMLElement, generator.build());

  const engine = engineAt(0);
  expect(seriesAt(engine, "profiles").data).toEqual([
    { time: 100 },
    { time: 200 },
  ]);
  const profile = engine.definitions.get("profiles") as SeriesDefinition<
    { time: number },
    { time: number },
    Record<string, never>
  >;
  const data = seriesAt(engine, "profiles").data as { time: number }[];
  const context = createFakeCanvasContext();
  profile.render(
    context,
    { w: 100, h: 100 } as never,
    engine,
    data,
    data,
    {},
    8,
    12,
  );

  expect(context.fillRect).toHaveBeenCalledTimes(4);
  expect(context.fillRect).toHaveBeenNthCalledWith(1, 10, 50, 5, 5);
  expect(context.fillRect).toHaveBeenNthCalledWith(2, 10, 45, 10, 5);
  expect(context.fillRect).toHaveBeenNthCalledWith(3, 60, 50, 20, 5);
  expect(context.fillRect).toHaveBeenNthCalledWith(4, 80, 45, 10, 5);
  expect(profile.valueRange?.(data, data, 0, data.length, {})).toEqual({
    lo: 9,
    hi: 11,
  });
});

test("renders only the range profile containing a one-point timeline", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  const generator = new ChartGenerator();
  generator.createChart({ id: "single-point-profile", timeline: [100] }).profile(
    [
      {
        id: "contains-point",
        placement: { type: "range", startTime: 90, endTime: 110 },
        bins: [{ low: 9, high: 10, value: 5 }],
      },
      {
        id: "outside-point",
        placement: { type: "range", startTime: 110, endTime: 120 },
        bins: [{ low: 1, high: 2, value: 10 }],
      },
    ],
    { id: "profiles" },
  );

  client.mount(container as unknown as HTMLElement, generator.build());

  const engine = engineAt(0);
  const profile = engine.definitions.get("profiles") as SeriesDefinition<
    { time: number },
    { time: number },
    Record<string, never>
  >;
  const data = seriesAt(engine, "profiles").data as { time: number }[];
  const context = createFakeCanvasContext();
  profile.render(
    context,
    { w: 100, h: 100 } as never,
    engine,
    data,
    data,
    {},
    8,
    12,
  );

  expect(context.fillRect).toHaveBeenCalledOnce();
  expect(context.fillRect).toHaveBeenCalledWith(6, 50, 8, 5);
  expect(profile.valueRange?.(data, data, 0, data.length, {})).toEqual({
    lo: 9,
    hi: 10,
  });
});

test("updates profile bins without replacing the mounted chart", () => {
  const createDocument = (high: number) => {
    const generator = new ChartGenerator();
    generator
      .createChart({ id: "profile-update", timeline: [100, 200] })
      .profile(
        [
          {
            id: "right-edge",
            placement: { type: "edge", side: "right" },
            bins: [{ low: 9, high, value: 10 }],
          },
        ],
        { id: "profiles" },
      );
    return generator.build();
  };

  const client = new ChartClient();
  const container = createFakeContainer();
  client.mount(container as unknown as HTMLElement, createDocument(10));
  const engine = engineAt(0);
  client.update(createDocument(12));

  const profile = engine.definitions.get("profiles") as SeriesDefinition<
    { time: number },
    { time: number },
    Record<string, never>
  >;
  const data = seriesAt(engine, "profiles").data as { time: number }[];
  expect(createChartMock).toHaveBeenCalledOnce();
  expect(profile.valueRange?.(data, data, 0, data.length, {})).toEqual({
    lo: 9,
    hi: 12,
  });
});

test("renders filled bands, OHLC ticks, and custom shaded regions", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  const generator = new ChartGenerator();
  generator
    .createChart({ id: "rendering", timeline: [100, 200, 300] })
    .band([12, 14, 13], [8, 9, 10], { id: "band" })
    .bars(
      [
        { time: 100, open: 10, high: 12, low: 9, close: 11, volume: 5 },
        { time: 200, open: 11, high: 14, low: 10, close: 13, volume: 7 },
        { time: 300, open: 13, high: 14, low: 12, close: 12, volume: 6 },
      ],
      { id: "bars" },
    )
    .custom([null, null, null], { id: "drawings" }, (context) => {
      context.line(
        [
          { time: 100, value: 10 },
          { time: 200, value: 12 },
        ],
        { extend: "right" },
      );
      context.rectangle({
        startTime: 100,
        endTime: 300,
        topValue: 12,
        bottomValue: 9,
      });
      context.timeRange({
        startTime: 100,
        endTime: 300,
        color: "blue",
      });
    });

  client.mount(
    container as unknown as HTMLElement,
    generator.build(),
  );
  const engine = engineAt(0);
  engine.viewEnd = 3;
  const pane = { w: 100, h: 100 } as never;
  const bandContext = createFakeCanvasContext();

  const band = engine.definitions.get("band") as SeriesDefinition<
    { time: number; upper: number | null; lower: number | null },
    { time: number; upper: number | null; lower: number | null },
    Record<string, never>
  >;
  const bandData = seriesAt(engine, "band").data as {
    time: number;
    upper: number | null;
    lower: number | null;
  }[];
  band.render(
    bandContext,
    pane,
    engine,
    bandData,
    bandData,
    {},
    0,
    20,
  );
  expect(bandContext.fill).toHaveBeenCalledTimes(2);

  const barsContext = createFakeCanvasContext();
  const bars = engine.definitions.get("bars") as SeriesDefinition<
    { time: number; open: number; high: number; low: number; close: number; volume: number },
    { time: number; open: number; high: number; low: number; close: number; volume: number },
    Record<string, never>
  >;
  const barsData = seriesAt(engine, "bars").data as {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  }[];
  engine.barWidth = 1;
  bars.render(barsContext, pane, engine, barsData, barsData, {}, 0, 20);
  expect(barsContext.moveTo).toHaveBeenCalledTimes(9);
  expect(barsContext.lineTo).toHaveBeenCalledTimes(9);
  expect(barsContext.moveTo).toHaveBeenNthCalledWith(2, 10, 50);
  expect(barsContext.lineTo).toHaveBeenNthCalledWith(2, 10.5, 50);
  expect(barsContext.moveTo).toHaveBeenNthCalledWith(3, 10.5, 45);
  expect(barsContext.lineTo).toHaveBeenNthCalledWith(3, 11, 45);

  const customContext = createFakeCanvasContext();
  const custom = engine.definitions.get("drawings") as SeriesDefinition<
    { time: number; value: number | null },
    { time: number; value: number | null },
    Record<string, never>
  >;
  const customData = seriesAt(engine, "drawings").data as {
    time: number;
    value: number | null;
  }[];
  const customValues = custom.compute(customData, {});
  custom.render(
    customContext,
    pane,
    engine,
    customData,
    customValues,
    {},
    0,
    20,
  );
  expect(customContext.fillRect).toHaveBeenCalledTimes(2);
  expect(customContext.strokeRect).toHaveBeenCalledOnce();
});

test("band auto-range excludes incomplete and isolated points", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  const generator = new ChartGenerator();
  generator
    .createChart({ id: "band-range", timeline: [100, 200, 300, 400, 500] })
    .band([10, 12, null, 1000, 14], [8, 9, 7, null, 11], { id: "band" });

  client.mount(container as unknown as HTMLElement, generator.build());
  const engine = engineAt(0);
  const band = engine.definitions.get("band") as SeriesDefinition<
    { time: number; upper: number | null; lower: number | null },
    { time: number; upper: number | null; lower: number | null },
    Record<string, never>
  >;
  const data = seriesAt(engine, "band").data as {
    time: number;
    upper: number | null;
    lower: number | null;
  }[];

  expect(band.valueRange?.(data, data, 0, data.length, {})).toEqual({
    lo: 8,
    hi: 12,
  });
});

test("forwards chart engine events without logging and unsubscribes when destroyed", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const listener = vi.fn();
  client.subscribe(listener);
  client.mount(container as unknown as HTMLElement, candleDocument());

  const engine = engineAt(0);
  const event: ChartEvent = { type: "time:crosshair", index: 3 };
  engine.emit(event);

  const forwardedEvent = {
    chartId: "market",
    event,
  };
  expect(listener).toHaveBeenCalledWith(forwardedEvent);
  expect(log).not.toHaveBeenCalled();

  client.destroy();
  expect(engine.unsubscribe).toHaveBeenCalledOnce();
  log.mockRestore();
});

test("updates a compatible snapshot without replacing its chart engine", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  client.mount(container as unknown as HTMLElement, candleDocument());

  const engine = engineAt(0);
  const series = seriesAt(engine, "series");
  client.update(candleDocument(11, "Updated market"));

  expect(createChartMock).toHaveBeenCalledOnce();
  expect(engine.api.applyOptions).toHaveBeenLastCalledWith({
    legend: "Updated market",
  });
  expect(series.setData).toHaveBeenCalledTimes(2);
  expect(series.data).toEqual([
    { time: 100, open: 9, high: 12, low: 8, close: 11, volume: 12 },
  ]);
});

test("replaces a chart engine when the series structure changes", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  client.mount(container as unknown as HTMLElement, candleDocument());

  const oldEngine = engineAt(0);
  const oldHost = container.children[0];
  client.update(lineDocument());

  expect(createChartMock).toHaveBeenCalledTimes(2);
  expect(oldEngine.api.destroy).toHaveBeenCalledOnce();
  expect(container.children).toHaveLength(1);
  expect(container.children[0]).not.toBe(oldHost);
  expect(seriesAt(engineAt(1), "series").data).toEqual([
    { time: 100, value: 10 },
  ]);
});

test("removes chart engines no longer present in the document", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  client.mount(container as unknown as HTMLElement, candleDocument());

  const engine = engineAt(0);
  client.update({ schemaVersion: 1, charts: [] });

  expect(engine.api.destroy).toHaveBeenCalledOnce();
  expect(container.children).toHaveLength(0);
});

test("destroy releases mounted engines and clears the host container", () => {
  const client = new ChartClient();
  const container = createFakeContainer();
  client.mount(container as unknown as HTMLElement, candleDocument());

  const engine = engineAt(0);
  client.destroy();

  expect(engine.api.destroy).toHaveBeenCalledOnce();
  expect(container.children).toHaveLength(0);
});

function createFakeEngine() {
  let eventListener: ((event: ChartEvent) => void) | undefined;
  const unsubscribe = vi.fn(() => {
    eventListener = undefined;
  });
  const engine = {
    _series: new Map<string, FakeSeries>(),
    definitions: new Map<string, unknown>(),
    _primarySeriesId: null as string | null,
    viewStart: 0,
    viewEnd: 1,
    barWidth: 8,
    utils: {
      xOf: vi.fn((index: number) => index * 10 + 10),
      yOf: vi.fn((value: number) => 100 - value * 5),
    },
    priceViewport: { auto: true, min: 0, max: 1 },
    timeScale: {
      scrollToRealTime: vi.fn(),
      setViewport: vi.fn(),
    },
    priceScale: {
      updateLayout: vi.fn(),
    },
    dirty: false,
    timeAxisDirty: false,
    overlayDirty: false,
    subscribe: vi.fn((listener: (event: ChartEvent) => void) => {
      eventListener = listener;
      return unsubscribe;
    }),
    unsubscribe,
    emit(event: ChartEvent) {
      eventListener?.(event);
    },
    api: {
      applyOptions: vi.fn(),
      addSeries: vi.fn(),
      getSeries: vi.fn(),
      assertSeriesTimeAlignment: vi.fn(),
      destroy: vi.fn(),
    },
  };

  engine.api.addSeries.mockImplementation((definition: { id: string }) => {
    engine.definitions.set(definition.id, definition);
    const series: FakeSeries = {
      data: [],
      setData(data) {
        series.data = [...data];
      },
    };
    vi.spyOn(series, "setData");
    engine._series.set(definition.id, series);
    engine._primarySeriesId ??= definition.id;
    return series;
  });
  engine.api.getSeries.mockImplementation(
    (id: string) => engine._series.get(id) ?? null,
  );

  return engine as unknown as ChartEngine & typeof engine;
}

function createFakeCanvasContext() {
  return {
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 6 })),
  } as unknown as CanvasRenderingContext2D;
}

function createFakeHost(hostList: FakeHost[]): FakeHost {
  const host: FakeHost = {
    className: "",
    dataset: {},
    parent: null,
    remove() {
      if (!host.parent) return;
      const index = host.parent.children.indexOf(host);
      if (index >= 0) host.parent.children.splice(index, 1);
      host.parent = null;
    },
  };
  hostList.push(host);
  return host;
}

function createFakeContainer(): FakeContainer {
  const container: FakeContainer = {
    children: [],
    append(host) {
      host.remove();
      host.parent = container;
      container.children.push(host);
    },
    replaceChildren() {
      for (const child of [...container.children]) child.remove();
    },
  };
  return container;
}

function candleDocument(close = 10, title = "Market") {
  const generator = new ChartGenerator();
  generator.createChart({ id: "market", title }).candles(
    [{ time: 100, open: 9, high: 12, low: 8, close, volume: 12 }],
    { id: "series" },
  );
  return generator.build();
}

function lineDocument() {
  const generator = new ChartGenerator();
  generator
    .createChart({ id: "market", title: "Market", timeline: [100] })
    .line([10], { id: "series" });
  return generator.build();
}

function engineAt(index: number): ReturnType<typeof createFakeEngine> {
  return createChartMock.mock.results[index]!.value;
}

function seriesAt(
  engine: ReturnType<typeof createFakeEngine>,
  id: string,
): FakeSeries {
  return engine._series.get(id)!;
}
