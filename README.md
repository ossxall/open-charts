# Open Charts

Open Charts is a TypeScript library for building serializable chart documents and rendering them in the browser. The primary API is `ChartGenerator`; `ChartClient` mounts and updates the generated charts.

## Install and styles

Import the stylesheet once from your application entry point. Give the chart host a defined height and width:

```ts
import "open-charts/style.css";
```

```css
#chart {
  width: 100%;
  height: 480px;
}
```

## Build and render a chart

```ts
import { ChartGenerator, type OHLCV } from "open-charts/generator";
import { ChartClient } from "open-charts/client";
import "open-charts/style.css";

const candles: OHLCV[] = [
  { time: 1_700_000_000, open: 100, high: 105, low: 98, close: 103, volume: 240 },
  { time: 1_700_003_600, open: 103, high: 108, low: 101, close: 106, volume: 310 },
];

const generator = new ChartGenerator();
generator
  .createChart({ id: "price", title: "Example market" })
  .candles(candles, { id: "ohlc" })
  .line(candles.map((bar) => bar.close), {
    id: "close",
    label: "Close",
    color: "#60a5fa",
  });

const chartDocument = generator.build();
const client = new ChartClient();
client.mount(document.querySelector<HTMLElement>("#chart")!, chartDocument);

// Apply a new complete snapshot when the chart data or definition changes.
// client.update(nextChartDocument);

// Call when the chart is no longer needed.
// client.destroy();
```

`ChartGenerator.build()` returns a JSON-serializable `ChartDocument`. It can be stored, transmitted, or rendered later. `ChartClient` is browser-side; mount it into an element with a defined size. Call `update()` with a new document to apply a snapshot, and `destroy()` to release the mounted charts.

## Charts and series

A generator can build multiple charts, each with its own timeline and price scale. Supported series are:

- `candles`
- `bars` (OHLC bars)
- `line`
- `step`
- `dots`
- `area`
- `histogram`
- `band` (filled area between upper and lower values)
- `profile` (volume or signed-delta bins by price)
- `custom`

All scalar series in a chart must have the same number of values as its timeline. Supply a strictly increasing Unix-seconds `timeline` in `createChart()` when the chart has no OHLC series; otherwise OHLC timestamps provide the timeline. Scalar values can be numbers or `null`; non-finite numeric values are serialized as gaps.

```ts
const chart = generator.createChart({
  id: "momentum",
  title: "Momentum",
  timeline: [1_700_000_000, 1_700_003_600],
});
chart.histogram([-0.5, 1.2], {
  id: "momentum-bars",
  color: "#26a69a",
  negativeColor: "#ef5350",
  baseValue: 0,
});

chart.band(upperValues, lowerValues, {
  id: "bollinger-band",
  color: "#8b5cf6",
  fillOpacity: 0.18,
});
```

Use `.bars(ohlcData)` to render OHLC bars instead of candle bodies. Bars can be overlaid with a candle series when their timestamps align. Use a separate chart when a series needs an independent price scale. `background` and `foreground` series layers set drawing order within a chart; they do not create additional panes.

## Volume and delta profiles

`profile()` renders one or more precomputed price profiles. Range profiles occupy the time interval they describe; edge profiles stay pinned to the left or right edge of the pane. Each bin supplies its lower and upper price bounds and a precomputed metric value. Use `volume` or `value` for non-negative measures such as volume, TPO, or trade count, and `delta` for signed values:

```ts
chart.profile(
  [
    {
      id: "window-1",
      metric: "volume",
      placement: { type: "range", startTime: windowStart, endTime: windowEnd },
      bins: [
        { low: 99, high: 100, value: 120 },
        { low: 100, high: 101, value: 245 },
      ],
    },
    {
      id: "right-edge-delta",
      metric: "delta",
      placement: { type: "edge", side: "right" },
      bins: [
        { low: 99, high: 100, value: -35 },
        { low: 100, high: 101, value: 62 },
      ],
    },
  ],
  { id: "profiles", maxWidth: 160 },
);
```

Add more range entries to show multiple profiles, such as one per 14-bar window. Delta bins use a zero-centered scale and separate positive/negative colors. The primitive draws the supplied bins; it does not aggregate volume by price, partition bars into windows, or calculate trade-side delta. Supply those calculations upstream. Accurate delta requires buy/sell or trade-side data; OHLCV alone is not sufficient.

## Visual callbacks and custom drawing

Built-in series accept an optional visual callback. It can assign per-point colors and add timestamp/value markers or labels. The callback’s results become part of the serializable snapshot:

```ts
chart.histogram(values, { id: "signals", color: "#60a5fa" }, (context) => {
  for (let index = 0; index < context.data.length; index += 1) {
    const value = context.data[index];
    const time = context.times[index];
    if (value === null || time === undefined) continue;

    if (value < 0) context.colorAt(time, "#ef5350");
    if (value > 1) {
      context.marker({ time, value, shape: "diamond", label: "High" });
    }
  }
});
```

The `custom()` primitive accepts drawing commands in chart time/value coordinates. `line()` supports optional left/right extension, `rectangle()` draws a filled price region, and `timeRange()` shades an interval across the pane without affecting its price scale. Put background shading on the `background` layer. Rectangle bounds are included in automatic price scaling. Keep callbacks deterministic and free of side effects because they run when a snapshot is built.

```ts
chart.custom([null, null], { id: "zones", layer: "background" }, (context) => {
  context.timeRange({
    startTime: sessionStart,
    endTime: sessionEnd,
    color: "#f59e0b",
    opacity: 0.12,
  });
  context.rectangle({
    startTime: zoneStart,
    endTime: zoneEnd,
    topValue: 105,
    bottomValue: 102,
    color: "#22c55e",
    fillOpacity: 0.2,
  });
});
```

## Reference lines

Use `priceLine()` for a horizontal price level and `timeLine()` for a vertical timestamp. Both support labels, colors, line widths, and solid, dashed, or dotted styles. Reference lines do not change automatic price scaling; price lines show a price-axis tag by default.

```ts
chart
  .priceLine(105, {
    id: "resistance",
    label: "Resistance",
    color: "#ef5350",
    lineStyle: "dashed",
  })
  .timeLine(sessionStart, {
    id: "session-open",
    label: "Session open",
    color: "#f59e0b",
    lineStyle: "dotted",
  });
```

Set `axisLabel: false` on a price line to hide its price-axis tag. A time line is drawn when its timestamp falls within the chart timeline.

## Legacy engine API

The package root is generator-first. Existing applications that use the lower-level engine can import its previous API from `open-charts/legacy`:

```ts
import { createChart, createIndicatorSeries } from "open-charts/legacy";
```

The `open-charts/generator` subpath contains only the document generator and its types. Import the browser renderer from `open-charts/client`. The package root continues to re-export both APIs for compatibility.

## Development

```sh
npm test
npm run build
npx typedoc
```

## License

GPL-3.0-only
