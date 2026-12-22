import { ChartEngine } from "./ChartEngine";

/**
 * Creates and initializes a new chart instance.
 *
 * @param container - The HTML element that will host the chart.
 * @returns A fully initialized chart engine.
 */
export function createChart(container: HTMLElement): ChartEngine {
  if (!(container instanceof HTMLElement)) {
    throw new Error("createChart: container must be an HTMLElement");
  }

  return new ChartEngine(container);
}
