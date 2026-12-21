# Canvas Chart Engine

A high-performance financial charting engine built with **TypeScript** and the **HTML5 Canvas API**.

Designed from the ground up for professional trading applications, the engine focuses on performance, modularity, and extensibility while remaining framework-agnostic.

---

## Styles

The package provides the layout and default UI styles for the chart. Import
them from your application entry point; they are not injected automatically:

```ts
import "open-charts/style.css";
```

The host element passed to `createChart()` must have a defined size. Customize
the default theme with CSS variables on that host, or add selector overrides
after the package stylesheet:

```css
.my-chart {
  --open-charts-background: #111827;
  --open-charts-text-color: #e5e7eb;
  --open-charts-muted-color: #9ca3af;
  --open-charts-border-color: #374151;
  --open-charts-axis-background: #111827;
  --open-charts-accent: #60a5fa;
}

.my-chart .open-charts-root .open-charts-time-axis {
  height: 32px;
}
```

---

## Features

* High-performance Canvas renderer
* Modular architecture
* Infinite horizontal scrolling
* Smooth zooming
* Free chart panning
* Vertical price navigation
* Independent rendering layers
* Indicator system
* Multiple drawing tools
* Crosshair
* Live price tracking
* Configurable centered watermark
* Custom overlays
* Price scale
* Time scale
* Scrollbar
* Responsive layout
* Mobile touch support
* Zero external dependencies

---

## Architecture

![Architecture](arch.png)

The engine is organized into independent modules that communicate through the central `ChartEngine` instance.

### Pane and series model

Each `ChartEngine` represents one plot pane with a shared time viewport and
price scale. Series registered with `addSeries()` are overlays in that pane;
they are expected to use the same timeline and price coordinate system.
The first registered series is the primary series and defines the canonical
timeline. If it is destroyed, the next registered series becomes primary.
In automatic mode, the price range is the union of the visible ranges reported
by enabled series. If the primary series omits `valueRange`, its OHLC values
provide the fallback range; series with no visible values can return `null`.
Manually selected price ranges take precedence over automatic scaling.
After updating a group of series, `chart.api.assertSeriesTimeAlignment()` can
verify that their populated data uses the same strictly increasing timestamps.

The `background` and `foreground` series layers control drawing order only.
They do not create separate panes or price scales. To display data in an
independent pane with its own price scale, create another chart instance and
synchronize its time viewport or crosshair through the chart events and
`timeScale` API.

### Scalar indicator adapter

`createIndicatorSeries()` adapts a scalar indicator output to an Open Charts
series. Its points use `{ time, value }`, where `value` may be `null`; null and
non-finite values are drawn as gaps. Lines, steps, dots, bars, and areas are
supported, with automatic visible-range calculation:

```ts
import { createChart, createIndicatorSeries } from "open-charts";

const chart = createChart(document.querySelector("#indicator")!);
const series = chart.api.addSeries(
  createIndicatorSeries({
    id: "rsi",
    label: "RSI",
    color: "#38bdf8",
    visual: { kind: "line", lineWidth: 2 },
  }),
);
series.setData([
  { time: 1_700_000_000, value: null },
  { time: 1_700_003_600, value: 42.5 },
]);
```

Indicators whose values are not in the same coordinate system as price should
use a separate chart instance, which gives them an independent price scale.
`createIndicatorSeries` supports one output series; paired fills such as
`fillBetween` need an adapter that manages both series.

The repository includes a Vite server for generated preview pages. From this
package directory, run `npm run preview:generated`, then open
`/generated_indicators/<indicator-slug>/index.html` on the printed local URL.

```
ChartEngine
│
├── Core
│   ├── Rendering
│   ├── Layout
│   ├── Events
│   ├── Time Scale
│   ├── Price Scale
│   └── Utilities
│
├── Series
│   ├── Candles
│   ├── Line
│   ├── Area
│   └── Custom Series (overlays sharing the pane's scales)
│
├── Indicators
│
├── Drawings
│
├── Overlay
│
└── UI
```

Every subsystem is isolated, making it easy to extend without modifying the rendering pipeline.

---

## Watermark

Set a centered watermark with `watermark`. It is enabled by default and visible
only while the chart has no data. Set `showWatermark` to `false` to disable it,
or set `watermarkAlwaysVisible` to `true` to keep it visible after data is
loaded:

```ts
chart.api.applyOptions({
  watermark: "BTC/USD",
  showWatermark: true,
  watermarkAlwaysVisible: true,
});
```

---

## Chart markers

Use the public marker API for sparse events such as entries, exits, alerts, or
annotations. Marker timestamps must match a point in the primary series. The
annotation layer follows the chart viewport and does not affect price scaling.

```ts
chart.api.setMarkers([
  {
    id: "entry-42",
    time: 1_700_000_000,
    position: "atPrice",
    price: 42_500,
    shape: "arrowUp",
    color: "#089981",
    label: "B",
    group: "fills",
  },
  {
    id: "signal-43",
    time: 1_700_000_060,
    position: "aboveBar",
    shape: "circle",
    variant: "outline",
    color: "#f23645",
    group: "signals",
  },
]);

chart.api.clearMarkers();
```

`position` can be `aboveBar`, `belowBar`, or `atPrice` (which requires a
finite `price`). Supported shapes are `arrowUp`, `arrowDown`, `circle`, and
`diamond`. `variant: "outline"` draws a hollow marker; the default is filled.
Labels are compact and truncated to 24 characters. Calling `setMarkers`
replaces the full marker set; IDs must be unique within that set.

---

# Rendering Pipeline

The renderer is split into multiple canvas layers.

```
Main Layer
Overlay Layer
Price Scale
Time Scale
Drawing Layer
Interaction Layer
```

Only the layers that become dirty are redrawn, minimizing rendering cost.
Frames are scheduled on invalidation rather than continuously while the chart
is idle.

---

# Interaction

The engine supports desktop and touch interactions.

### Mouse

* Crosshair
* Wheel zoom
* Horizontal zoom
* Vertical zoom
* Free panning
* Scrollbar dragging

### Touch

* One-finger pan
* Two-finger pinch zoom

---

# Price Navigation

The price viewport supports:

* Automatic scaling
* Manual vertical panning
* Manual vertical zoom
* Live price tracking
* Dynamic visible range computation

---

# Time Navigation

The time scale supports:

* Infinite right padding
* Real-time scrolling
* Smooth zoom
* Adaptive labels
* Virtual timestamps
* Trading session extension

---

# Rendering Philosophy

The engine does **not** redraw the entire chart every frame.

Instead, each subsystem owns a dirty flag.

```
Main
Overlay
Time Axis
Price Axis
Drawings
```

Only the modified layers are rendered.

This significantly improves performance during interaction and avoids an
idle animation-frame loop.

---

# Project Structure

```
src/
│
├── chart/
├── renderer/
├── series/
├── indicators/
├── drawings/
├── overlay/
├── timeScale/
├── priceScale/
├── layout/
├── interaction/
├── utils/
└── ui/
```

Each directory contains a self-contained subsystem.

---

# Performance

The engine is designed to render thousands of candles while maintaining smooth interaction.

Optimizations include:

* Dirty rendering
* Virtual viewport
* Canvas layering
* Cached measurements
* Incremental redraws
* Adaptive label generation
* Minimal allocations
* Automatic host resizing and device-pixel-ratio updates

---

# Goals

This project aims to provide a lightweight yet professional financial charting engine that is:

* Fast
* Modular
* Extensible
* Framework independent
* Easy to customize

---

# Roadmap

* Multiple synchronized charts
* Advanced drawing tools
* Indicator marketplace
* Custom themes
* Plugin API
* Multiple panes
* Replay mode
* Animation system
* WebGL renderer
* Level II visualization

---

## License

GPL-3.0-only
