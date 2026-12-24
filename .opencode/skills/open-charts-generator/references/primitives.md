# ChartGenerator and primitive reference

Use the repository's exported types and implementation as the final authority.
This reference covers the public `ChartBuilder` methods from
`src/generator/core/ChartGenerator.ts` and all modules under
`src/generator/primitives/`.

## Imports and document model

```ts
import {
  ChartGenerator,
  type OHLCV,
  type ScalarValue,
} from "open-charts/generator";
```

`ChartGenerator.createChart(options?)` returns a chainable `ChartBuilder`.
`ChartGenerator.build()` returns a complete JSON-serializable document:

```ts
interface ChartDocument {
  schemaVersion: 1;
  charts: readonly ChartSnapshot[];
}
```

Each chart has its own timeline and price scale. Series in one chart share that
chart's scale; use multiple charts for independent price scales. `background`
and `foreground` layers control drawing order within a chart and do not create
panes.

## Timeline, data, and IDs

- Timeline values are finite, strictly increasing timestamps; documented usage
  is Unix seconds.
- A non-empty chart without OHLC data requires an explicit timeline in
  `createChart({ timeline })`.
- If no explicit timeline is supplied, the first OHLC series provides it.
  Additional OHLC series must have exactly matching timestamps.
- Scalar and custom series have one value per timeline entry. Bands have one
  upper and one lower value per timeline entry. `profile()` creates its
  timeline points from the chart timeline.
- `ScalarValue` is `number | null`. Non-finite scalar values are normalized to
  `null` gaps; input arrays are not mutated.
- Candle data must have finite fields, strictly increasing timestamps, and
  valid high/low bounds. The current `bars()` path checks timestamp alignment
  but does not perform the candle-specific OHLCV field validation; validate
  bar data in the application.
- Chart IDs must be non-empty and unique in a document. Series IDs must be
  non-empty and unique within each chart. Profile instance IDs must be
  non-empty and unique within their profile series.
- IDs and labels have defaults, but specify stable IDs when documents are
  updated or handed off to a client.

## Complete public primitive inventory

Every method below is available on `ChartBuilder`. `ScalarValue` means
`number | null`; visual callbacks are optional unless marked required.

| Method and input | Options | Source module | Purpose |
| --- | --- | --- | --- |
| `candles(data: readonly OHLCV[], options?, visual?)` | `CandleOptions` | `primitives/candles/` | OHLCV candlesticks; one candle series maximum per chart. |
| `bars(data: readonly OHLCV[], options?, visual?)` | `BarOptions` (alias of `CandleOptions`) | `primitives/candles/` | OHLC bars aligned to the chart timeline. |
| `line(data: readonly ScalarValue[], options?, visual?)` | `PrimitiveOptions` | `primitives/line/` | Continuous scalar series. |
| `step(data: readonly ScalarValue[], options?, visual?)` | `PrimitiveOptions` | `primitives/step/` | Step-like scalar series. |
| `dots(data: readonly ScalarValue[], options?, visual?)` | `PrimitiveOptions` | `primitives/dots/` | Scalar points. |
| `area(data: readonly ScalarValue[], options?, visual?)` | `PrimitiveOptions` | `primitives/area/` | Filled scalar series. |
| `histogram(data: readonly ScalarValue[], options?, visual?)` | `PrimitiveOptions` | `primitives/histogram/` | Scalar bars, including derived volume values; there is no separate volume builder method. |
| `band(upper: readonly ScalarValue[], lower: readonly ScalarValue[], options?)` | `BandOptions` | `primitives/band/` | Filled region between two aligned values. |
| `profile(profiles: readonly ProfileInstance[], options?)` | `ProfileOptions` | `primitives/profile/` | Render precomputed price bins. |
| `priceLine(price: number, options?)` | `PriceLineOptions` | `primitives/referenceLine/` | Horizontal price reference. |
| `timeLine(time: number, options?)` | `TimeLineOptions` | `primitives/referenceLine/` | Vertical time reference. |
| `custom(data: readonly ScalarValue[], options: PrimitiveOptions, draw: (context: CustomDrawContext) => void)` | `PrimitiveOptions` | `primitives/custom/` | Serialized custom drawing in chart time/value coordinates. |

`primitives/shared/` contains common types, timeline validation, scalar cloning,
and primitive-construction helpers. It does not expose additional
`ChartBuilder` series methods. Use `ChartBuilder` rather than importing internal
primitive factory functions.

## Options and defaults

### Shared scalar-series options

`PrimitiveOptions` fields:

- `id`, `label`, `color`
- `layer: "background" | "foreground"` (default `"foreground"`)
- `priceTagColor`
- `lineWidth` (default `2`; finite and between `0.5` and `8`)
- `baseValue` (default `0`; must be finite)
- `negativeColor` (defaults to the series color)

Default generated series IDs use the primitive type and its position, such as
`line-1`; labels default to IDs. Default colors are:

| Method | Default color |
| --- | --- |
| `line`, `step`, `dots`, `area` | `#e7e8ea` |
| `histogram` | `#ab47bc` |
| `custom` | `#ff9800` |
| `band`, `profile` | `#60a5fa` |
| `priceLine`, `timeLine` | `#9ca3af` |
| `candles`, `bars` bull color | `#26a69a` |
| `candles`, `bars` bear color | `#ef5350` |

### OHLC options

`CandleOptions` (also `BarOptions`) fields are `id`, `label`, `bullColor`,
`bearColor`, and `layer`. The default layer is `"foreground"`.

`OHLCV` requires `time`, `open`, `high`, `low`, `close`, and `volume`, all
numeric.

### Band options

`BandOptions` fields are `id`, `label`, `color`, `layer`, and `fillOpacity`.
The default fill opacity is `0.2` and must be finite in the range `0..1`.
Default color is `#60a5fa`.

### Profile options and input

`ProfileOptions` fields are `id`, `label`, `color`, `positiveColor`,
`negativeColor`, `layer`, `maxWidth`, and `opacity`.

- `maxWidth` defaults to `140` pixels and must be greater than `0` and at most
  `1000`.
- `opacity` defaults to `0.8` and must be in `0..1`.
- Default colors: profile `#60a5fa`, positive `#26a69a`, negative `#ef5350`.

Each `ProfileInstance` has `bins`, `placement`, and optional `id`, `metric`,
`color`, `positiveColor`, and `negativeColor`. Metrics are `"volume"`,
`"delta"`, and `"value"`; the default is `"volume"`.

- A bin has finite `low`, `high`, and `value`, with `low < high`.
- A profile must contain at least one bin. Bins may not overlap.
- Non-delta metrics cannot use negative bin values; delta may be signed.
- `range` placement requires finite `startTime < endTime`; `align` is `"left"`
  or `"right"` and defaults to `"left"`.
- `edge` placement uses side `"left"` or `"right"` and defaults to `"right"`.
- Bins and profile aggregates must be computed upstream. OHLCV alone does not
  provide trade-side information for accurate buy/sell delta.

### Reference-line options

`ReferenceLineOptions` fields are `id`, `label`, `color`, `layer`, `lineWidth`,
and `lineStyle`. Styles are `"solid"`, `"dashed"`, or `"dotted"`; line width
defaults to `1` and must be between `0.5` and `8`. A supplied reference label
must be a non-empty string of at most 128 characters.

`PriceLineOptions` also has `axisLabel` (default `true`). Price lines do not
change automatic price scaling. A time line is rendered when its timestamp is
within the chart timeline's visible range.

## Visual callbacks

Candles, bars, line, step, dots, area, and histogram accept:

```ts
(context: PrimitiveVisualContext<TData>) => void
```

The context exposes read-only `data` and `times`, plus:

- `indexOfTime(time)`: exact timestamp lookup.
- `colorAt(time, color)`: per-point color override.
- `marker({ time, value, shape?, color?, label? })`.
- `label({ time, value, text, color? })`.

Visual timestamps must exactly match the primitive timeline; annotation
coordinates must be finite. Marker shapes are `"circle"`, `"diamond"`,
`"arrowUp"`, and `"arrowDown"`. Visual colors must be CSS color keywords or
hex colors. Marker labels are limited to 128 characters; text labels must be
non-empty and at most 128 characters. Callbacks run during `build()` and should
be deterministic and side-effect-free.

`band()` and `profile()` do not accept this visual callback argument.

## Custom drawing

`custom(data, options, draw)` requires a callback. Its `CustomDrawContext`
extends `PrimitiveVisualContext<ScalarValue>` and adds:

- `line(points, style?)`: points are `{ time, value }` or `null`. Optional
  `extend` is `"left"`, `"right"`, or `"both"` and requires exactly two
  non-null points at distinct timestamps. Non-null points must have finite
  values and timestamps present on the chart timeline. `lineWidth` defaults to
  the series `lineWidth` or `2` and must be between `0.5` and `8`.
- `rectangle({ startTime, endTime, topValue, bottomValue, color?, fillOpacity?, lineWidth? })`:
  finite `startTime < endTime`, finite `topValue >= bottomValue`,
  `fillOpacity` defaults to `0.2` and must be in `0..1`; `lineWidth` defaults
  to `1` and must be between `0.5` and `8`. Rectangle bounds affect automatic
  price scaling.
- `timeRange({ startTime, endTime, color?, opacity? })`: finite
  `startTime < endTime`; opacity defaults to `0.12` and must be in `0..1`. It
  shades the pane without changing its price scale.

Drawing coordinates are chart timestamps and values, never canvas pixels.
Commands are generated during `build()` and serialized in the document. Use
`layer: "background"` for background shading when appropriate.

## Composition recipes

### Candles with a comparable-value overlay

Only overlay data with a compatible value scale. Calculate indicators
upstream.

```ts
const candles: OHLCV[] = [
  { time: 1_700_000_000, open: 100, high: 105, low: 98, close: 103, volume: 240 },
  { time: 1_700_003_600, open: 103, high: 108, low: 101, close: 106, volume: 310 },
];
const closeValues: ScalarValue[] = candles.map((bar) => bar.close);

const generator = new ChartGenerator();
generator
  .createChart({ id: "price", title: "Price" })
  .candles(candles, { id: "ohlc" })
  .line(closeValues, {
    id: "close-overlay",
    label: "Close",
    color: "#60a5fa",
  });

const document = generator.build();
```

The candles provide the chart timeline. `closeValues` has one value per
candle. For an indicator overlay, calculate its values upstream and preserve
the same alignment.

### Scalar-only chart

```ts
const chart = new ChartGenerator();
chart
  .createChart({
    id: "momentum",
    title: "Momentum",
    timeline: [1_700_000_000, 1_700_003_600],
  })
  .histogram([-0.5, 1.2], {
    id: "momentum-bars",
    color: "#26a69a",
    negativeColor: "#ef5350",
    baseValue: 0,
  });

const document = chart.build();
```

### Band and histogram

Use separate charts when the band and histogram need independent value scales.

```ts
const generator = new ChartGenerator();
const timeline = [1_700_000_000, 1_700_003_600, 1_700_007_200];

generator
  .createChart({ id: "range", timeline })
  .band([12, 14, 13], [8, 9, 10], {
    id: "range-band",
    color: "#8b5cf6",
    fillOpacity: 0.18,
  });

generator
  .createChart({ id: "momentum", timeline })
  .histogram([-0.5, 1.2, 0.3], {
    id: "momentum-bars",
    baseValue: 0,
    negativeColor: "#ef5350",
  });

const document = generator.build();
```

### Visual callback

Visual callbacks run during `build()`. Use exact timestamps from the callback
context and avoid side effects.

```ts
const timeline = [1_700_000_000, 1_700_003_600, 1_700_007_200];
const values: ScalarValue[] = [0.2, 1.4, -0.3];
const generator = new ChartGenerator();

generator
  .createChart({ id: "signals", timeline })
  .line(values, { id: "signal" }, (context) => {
    const time = context.times[1];
    const value = context.data[1];
    if (time === undefined || value === null || value === undefined) return;

    context.colorAt(time, "orange");
    context.marker({ time, value, shape: "diamond", label: "High" });
  });

const document = generator.build();
```

### Range and edge profiles

```ts
const generator = new ChartGenerator();
const chart = generator.createChart({
  id: "profiles",
  timeline: [1_700_000_000, 1_700_003_600],
});

chart.profile(
  [
    {
      id: "window",
      metric: "volume",
      placement: {
        type: "range",
        startTime: 1_700_000_000,
        endTime: 1_700_003_600,
      },
      bins: [{ low: 99, high: 100, value: 120 }],
    },
    {
      id: "right-delta",
      metric: "delta",
      placement: { type: "edge", side: "right" },
      bins: [{ low: 99, high: 100, value: -35 }],
    },
  ],
  { id: "profiles", maxWidth: 160 },
);

const document = generator.build();
```

The profile draws these supplied bins; calculations and bucketing remain
upstream. See `README.md` and `src/generator/core/chartGenerator.test.ts` for
additional verified examples.

### Custom background shading

Use chart coordinates in custom drawing callbacks and choose the background
layer for shading behind series.

```ts
const timeline = [1_700_000_000, 1_700_003_600];
const generator = new ChartGenerator();

generator
  .createChart({ id: "session", timeline })
  .custom([null, null], { id: "session-shading", layer: "background" }, (ctx) => {
    ctx.timeRange({
      startTime: timeline[0]!,
      endTime: timeline[1]!,
      color: "#f59e0b",
      opacity: 0.12,
    });
  });

const document = generator.build();
```

