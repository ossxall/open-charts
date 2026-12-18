import type { ChartMarker, ChartMarkerShape } from "../core/types";
import type { ChartEngine } from "../core/ChartEngine";

const MARKER_RADIUS = 4;
const BAR_MARKER_GAP = 3;
const MAX_LABEL_LENGTH = 24;

/** Renders timestamp-anchored markers on the persistent drawings canvas. */
export function _renderMarkers(
  engine: ChartEngine,
  priceMin: number,
  priceMax: number,
): void {
  const data = engine.data as readonly {
    time: number;
    high?: number;
    low?: number;
  }[];
  const markers = engine._markers;
  const pane = engine.panes.main;
  if (markers.length === 0 || data.length === 0) return;

  const start = Math.max(0, Math.floor(engine.viewStart));
  const end = Math.min(data.length, Math.ceil(engine.viewEnd));
  if (end <= start) return;

  const firstTime = data[start]!.time;
  const lastTime = data[end - 1]!.time;
  let markerIndex = lowerBoundMarkerTime(markers, firstTime);
  let dataIndex = start;
  const ctx = engine.ctxDrawings;

  while (markerIndex < markers.length) {
    const marker = markers[markerIndex]!;
    if (marker.time > lastTime) break;

    while (dataIndex < end && data[dataIndex]!.time < marker.time) {
      dataIndex++;
    }
    if (dataIndex >= end) break;

    if (data[dataIndex]!.time === marker.time) {
      const bar = data[dataIndex]!;
      const x = engine.utils.xOf(dataIndex);
      const y = markerY(engine, marker, bar, priceMin, priceMax);
      if (
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        x >= -MARKER_RADIUS &&
        x <= engine.chartW + MARKER_RADIUS &&
        y >= -MARKER_RADIUS &&
        y <= pane.h + MARKER_RADIUS
      ) {
        drawMarker(ctx, marker, x, y, engine);
      }
    }
    markerIndex++;
  }
}

function lowerBoundMarkerTime(
  markers: readonly ChartMarker[],
  time: number,
): number {
  let low = 0;
  let high = markers.length;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (markers[middle]!.time < time) low = middle + 1;
    else high = middle;
  }
  return low;
}

function markerY(
  engine: ChartEngine,
  marker: ChartMarker,
  bar: { high?: number; low?: number },
  priceMin: number,
  priceMax: number,
): number {
  const pane = engine.panes.main;
  const offset = marker.offset ?? 0;
  if (marker.position === "atPrice") {
    return engine.utils.yOf(marker.price!, pane, priceMin, priceMax) + offset;
  }

  const radius = markerRadius(engine);
  const above = marker.position === "aboveBar";
  const anchor = above ? bar.high : bar.low;
  if (typeof anchor !== "number" || !Number.isFinite(anchor)) {
    return Number.NaN;
  }

  const y =
    engine.utils.yOf(anchor, pane, priceMin, priceMax) +
    (above ? -1 : 1) * (radius + BAR_MARKER_GAP) +
    offset;
  return Math.max(radius + 1, Math.min(pane.h - radius - 1, y));
}

function markerRadius(engine: ChartEngine): number {
  return engine.barWidth < 5 ? 3 : MARKER_RADIUS;
}

function drawMarker(
  ctx: CanvasRenderingContext2D,
  marker: ChartMarker,
  x: number,
  y: number,
  engine: ChartEngine,
): void {
  const radius = markerRadius(engine);
  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = marker.color;
  ctx.fillStyle = marker.color;
  ctx.lineWidth = 1.5;

  drawShape(ctx, marker.shape, x, y, radius);
  if (marker.variant === "outline") ctx.stroke();
  else ctx.fill();
  ctx.restore();

  if (marker.label) drawLabel(ctx, marker.label, marker.color, x, y, radius, engine);
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: ChartMarkerShape,
  x: number,
  y: number,
  radius: number,
): void {
  switch (shape) {
    case "circle":
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      break;
    case "diamond":
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.closePath();
      break;
    case "arrowUp":
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y + radius);
      ctx.lineTo(x - radius, y + radius);
      ctx.closePath();
      break;
    case "arrowDown":
      ctx.moveTo(x, y + radius);
      ctx.lineTo(x + radius, y - radius);
      ctx.lineTo(x - radius, y - radius);
      ctx.closePath();
      break;
  }
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  rawLabel: string,
  color: string,
  x: number,
  y: number,
  radius: number,
  engine: ChartEngine,
): void {
  const label = rawLabel.slice(0, MAX_LABEL_LENGTH);
  ctx.save();
  ctx.font = `${engine.options.fontSizeSmall} ${engine.options.fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(label).width + 6;
  const preferredLeft = x + radius + 3;
  const left =
    preferredLeft + width > engine.chartW
      ? Math.max(0, x - radius - 3 - width)
      : preferredLeft;
  const top = Math.max(0, Math.min(engine.panes.main.h - 12, y - 6));
  ctx.fillStyle = color;
  ctx.fillRect(left, top, width, 12);
  ctx.fillStyle = engine.options.colors.bg;
  ctx.fillText(label, left + 3, top + 6);
  ctx.restore();
}
