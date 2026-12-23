import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { ChartEngine } from "../../core/ChartEngine";
import type { ChartEvent } from "../../core/types";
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

test("forwards and logs chart engine events and unsubscribes when destroyed", () => {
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
  expect(log).toHaveBeenCalledWith("[ChartClient] Chart event", forwardedEvent);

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
    _primarySeriesId: null as string | null,
    viewStart: 0,
    viewEnd: 1,
    barWidth: 8,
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
