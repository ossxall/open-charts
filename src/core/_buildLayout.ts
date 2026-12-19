import type { ChartEngine } from "./ChartEngine";

/**
 * Builds and injects the chart DOM structure into the container.
 *
 * The layout includes:
 * - Main chart pane and rendering canvases
 * - Time axis
 * - Horizontal scrollbar
 * - Legend and indicators containers
 * - Debug/status bar
 */
export function _buildLayout(engine: ChartEngine): void {
  const root = document.createElement("div");
  root.className = "open-charts-root";
  Object.assign(root.style, {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    flex: "1 1 0%",
    width: "100%",
    height: "100%",
    minWidth: "0",
    minHeight: "0",
    overflow: "hidden",
    boxSizing: "border-box",
  });

  root.innerHTML = `
    <div class="pane open-charts-pane-main">
      <canvas class="chart-canvas open-charts-canvas-main"></canvas>
      <canvas class="drawings-canvas open-charts-canvas-drawings"></canvas>
      <canvas class="pricescale-canvas open-charts-canvas-pricescale"></canvas>
      <canvas class="overlay-canvas open-charts-canvas-overlay"></canvas>
      <div class="open-charts-watermark" aria-hidden="true" hidden></div>
    </div>

    <div class="open-charts-time-axis">
      <canvas class="time-canvas open-charts-canvas-time"></canvas>
    </div>

    <div class="open-charts-scrollbar">
      <div class="open-charts-scrollthumb"></div>
    </div>

    <div class="open-charts-legend"></div>
    
    <div class="open-charts-indicators"></div>

    <div class="chart-overlay-ui">
      <button class="open-charts-crosshair-plus-btn">
        +
      </button>
    </div>
  `;

  engine.area.append(root);
  engine.rootEl = root;
}
