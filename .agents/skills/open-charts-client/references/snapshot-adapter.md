# ChartDocument snapshot adapter

The client consumes public generator snapshots. Verify the current exported
types before changing mappings. Do not derive indicator values or reinterpret
missing data in this adapter.

## Snapshot-to-renderer mapping

| Snapshot type | Client behavior |
| --- | --- |
| `candles` | Maps OHLCV points to an OHLC series definition. Per-point visual colors are attached by timestamp when present. |
| `bars` | Uses the OHLC definition with bar rendering. |
| `line`, `step`, `dots`, `area` | Maps to indicator series with the matching visual kind and aligned `{ time, value }` data. |
| `histogram` | Maps to indicator bars; uses `baseValue` and `negativeColor`. |
| `band` | Preserves `{ time, upper, lower }` points and uses the snapshot fill opacity. |
| `profile` | Uses timeline points for alignment and snapshot profile bins/placement for custom rendering. |
| `priceLine`, `timeLine` | Uses timeline points for alignment and snapshot state for reference-line rendering. |
| `custom` | Uses `{ time, value }` data plus serialized line, rectangle, and time-range commands. |

Visual annotations are rendered from the serialized `visual` snapshot. The
client maps per-point colors by timestamp to the corresponding rendered data
points.

## Update and compatibility behavior

`ChartClient.update()` applies a complete `ChartDocument`. It removes charts
whose IDs are no longer present, creates missing charts, and updates compatible
charts. It also checks series time alignment after setting data.

The current implementation computes a structural signature from chart series.
It includes series IDs, types, labels, colors, layers, and type-specific
structural visual options. A changed signature recreates that chart's engine;
compatible changes update its series and preserve view state where possible.
Inspect `chartStructure()` in `src/generator/client/ChartClient.ts` and its
tests before relying on the exact signature fields.

For a document feature the adapter does not support:

1. Verify the public series snapshot type and schema version.
2. Add or change the shared generator/client contract explicitly if necessary.
3. Update generator serialization tests and client adapter tests.
4. Do not invent a client-only series type or silently coerce the document.

## Scale and rendering caveats

- Series in a chart share the chart price scale. Use separate charts for
  independent scales.
- `background` and `foreground` control drawing order, not separate panes.
- `priceLine` does not contribute to automatic price scaling.
- A custom `timeRange` shades the pane without affecting its price scale;
  custom line and rectangle values can affect the range.
- Profiles render the bins supplied in the snapshot; profile aggregation is
  not part of client adaptation.

