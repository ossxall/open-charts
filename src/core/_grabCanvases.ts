import type { ChartEngine } from "./ChartEngine";

/**
 * Retrieves all chart DOM elements and initializes their
 * corresponding 2D rendering contexts.
 */
export function _grabCanvases(engine: ChartEngine): void {
  const root: HTMLElement = engine.rootEl;

  // CANVAS
  engine.cMain = root.querySelector(
    ".open-charts-canvas-main",
  ) as HTMLCanvasElement;
  engine.cDrawings = root.querySelector(
    ".open-charts-canvas-drawings",
  ) as HTMLCanvasElement;
  engine.pScale = root.querySelector(
    ".open-charts-canvas-pricescale",
  ) as HTMLCanvasElement;
  engine.oMain = root.querySelector(
    ".open-charts-canvas-overlay",
  ) as HTMLCanvasElement;
  engine.cTime = root.querySelector(
    ".open-charts-canvas-time",
  ) as HTMLCanvasElement;

  // CONTEXTS
  engine.ctxMain = engine.cMain.getContext("2d") as CanvasRenderingContext2D;
  engine.ctxDrawings = engine.cDrawings.getContext(
    "2d",
  ) as CanvasRenderingContext2D;
  engine.ctxPScale = engine.pScale.getContext("2d") as CanvasRenderingContext2D;
  engine.ctxOMain = engine.oMain.getContext("2d") as CanvasRenderingContext2D;
  engine.ctxTime = engine.cTime.getContext("2d") as CanvasRenderingContext2D;

  // CONTAINERS
  engine.legendDiv = root.querySelector(".open-charts-legend") as HTMLElement;
  engine.indicatorsDiv = root.querySelector(
    ".open-charts-indicators",
  ) as HTMLElement;
  engine.paneMainEl = root.querySelector(
    ".open-charts-pane-main",
  ) as HTMLElement;
  engine.watermarkDiv = root.querySelector(
    ".open-charts-watermark",
  ) as HTMLElement;
  engine.timeAxisEl = root.querySelector(
    ".open-charts-time-axis",
  ) as HTMLElement;
  engine.scrollbarEl = root.querySelector(
    ".open-charts-scrollbar",
  ) as HTMLElement;
  engine.scrollThumbEl = root.querySelector(
    ".open-charts-scrollthumb",
  ) as HTMLElement;

  engine.crosshairPlusButton = root.querySelector(
    ".open-charts-crosshair-plus-btn",
  ) as HTMLElement;
}
