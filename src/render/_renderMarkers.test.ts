import { expect, test, vi } from "vitest";
import type { ChartEngine } from "../core/ChartEngine";
import { _renderMarkers } from "./_renderMarkers";

function createContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 8 })),
  } as unknown as CanvasRenderingContext2D;
}

test("draws only markers with timestamps in the visible primary-series range", () => {
  const context = createContext();
  const engine = {
    data: [
      { time: 10, high: 12, low: 8 },
      { time: 20, high: 22, low: 18 },
      { time: 30, high: 32, low: 28 },
    ],
    _markers: [
      {
        id: "visible",
        time: 20,
        position: "belowBar",
        shape: "circle",
        variant: "outline",
        color: "green",
      },
      {
        id: "after",
        time: 30,
        position: "atPrice",
        price: 30,
        shape: "arrowDown",
        color: "red",
      },
    ],
    viewStart: 1,
    viewEnd: 2,
    chartW: 250,
    barWidth: 8,
    ctxDrawings: context,
    panes: { main: { h: 200 } },
    utils: {
      xOf: vi.fn((index: number) => index * 10),
      yOf: vi.fn((price: number) => 100 - price),
    },
    options: {
      fontSizeSmall: "9px",
      fontFamily: "Inter",
      colors: { bg: "#090a0b" },
    },
  } as unknown as ChartEngine;

  _renderMarkers(engine, 0, 40);

  expect(engine.utils.xOf).toHaveBeenCalledOnce();
  expect(engine.utils.xOf).toHaveBeenCalledWith(1);
  expect(engine.utils.yOf).toHaveBeenCalledWith(
    18,
    engine.panes.main,
    0,
    40,
  );
  expect(context.stroke).toHaveBeenCalledOnce();
  expect(context.fill).not.toHaveBeenCalled();
});

test("renders a fill marker at its exact price and compact label", () => {
  const context = createContext();
  const engine = {
    data: [{ time: 10, high: 12, low: 8 }],
    _markers: [
      {
        id: "fill",
        time: 10,
        position: "atPrice",
        price: 11,
        shape: "arrowUp",
        color: "green",
        label: "B",
      },
    ],
    viewStart: 0,
    viewEnd: 1,
    chartW: 250,
    barWidth: 8,
    ctxDrawings: context,
    panes: { main: { h: 200 } },
    utils: {
      xOf: vi.fn(() => 10),
      yOf: vi.fn((price: number) => 100 - price),
    },
    options: {
      fontSizeSmall: "9px",
      fontFamily: "Inter",
      colors: { bg: "#090a0b" },
    },
  } as unknown as ChartEngine;

  _renderMarkers(engine, 0, 40);

  expect(engine.utils.yOf).toHaveBeenCalledWith(
    11,
    engine.panes.main,
    0,
    40,
  );
  expect(context.fill).toHaveBeenCalledOnce();
  expect(context.fillText).toHaveBeenCalledWith("B", expect.any(Number), 89);
});
