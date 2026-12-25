# Open Charts Agent Skills Specification

## 1. Purpose

Define two complementary, role-specific AI-agent skills for the `open-charts`
TypeScript library:

1. A generator skill for agents that create chart documents using
   `ChartGenerator` and its primitives.
2. A client skill for agents that implement browser-side rendering and lifecycle
   behavior using `ChartClient`.

An agent should be able to load only the skill for its assigned role. The
generator agent must not need to implement or understand client internals; the
client agent must not need to create or transform generator inputs beyond
consuming the public `ChartDocument` contract.

## 2. Audience and activation

The skills are intended for coding agents working in applications or
repositories that use `open-charts`. They must have distinct names and
descriptions so compatible agents can identify the relevant skill without
implying that every agent owns both layers. The skill content must not depend on
OpenCode-specific tools, metadata, or instructions.

### 2.1 Generator skill

Suggested ID: `open-charts-generator`.

It should activate for:

- Creating or modifying `ChartGenerator` code.
- Selecting, configuring, and composing generator primitives.
- Preparing data and timelines for a `ChartDocument`.
- Adding generator visual callbacks, annotations, profiles, or custom drawing.
- Debugging generator validation and serialization errors.

It must not direct the agent to implement `ChartClient`, canvas rendering, DOM
lifecycle behavior, or engine interactions.

### 2.2 Client skill

Suggested ID: `open-charts-client`.

It should activate for:

- Mounting, updating, or destroying charts with `ChartClient`.
- Adapting a `ChartDocument` to browser-rendered charts.
- Managing client events and browser lifecycle behavior.
- Debugging client rendering, update, or resource-cleanup behavior.

It must not direct the agent to calculate indicators, build profile bins, or
change generator semantics when the task is limited to consuming a valid
`ChartDocument`.

## 3. Proposed skill layout

```text
.agents/skills/open-charts-generator/
├── SKILL.md
└── references/
    └── primitives.md

.agents/skills/open-charts-client/
├── SKILL.md
└── references/
    ├── client-lifecycle.md
    └── snapshot-adapter.md
```

Use the portable Agent Skills directory format: a skill directory containing a
`SKILL.md` with `name` and `description` frontmatter, plus optional relative
references. `.agents/skills/` is the canonical repository location. Since
discovery paths vary between agents, provide installation or path instructions
for tools that do not discover this location; do not fork the skill content or
add vendor-specific metadata. Keep each `SKILL.md` concise and role-specific.
Use lowercase kebab-case names that match their skill directory names.
Do not make the generator skill load client internals, or the client skill load
every primitive implementation.

## 4. Responsibility boundaries and handoff

### 4.1 Generator agent owns

- Building and validating `ChartDocument` values.
- Choosing and configuring generator series and visual primitives.
- Aligning data to each chart timeline.
- Performing calculations upstream of primitives that expect precomputed data.
- Generator tests and changes under `src/generator/core` and
  `src/generator/primitives`.

The generator agent should treat browser rendering as a separate consumer of
the public document contract.

### 4.2 Client agent owns

- Consuming the public `ChartDocument` type.
- Mounting, updating, and destroying browser-side charts through `ChartClient`.
- Mapping supported snapshot series to engine series and render behavior.
- Forwarding client events and managing browser resources.
- Client tests and changes under `src/generator/client`.

The client agent should not silently reinterpret, recalculate, or repair
generator data. If a rendering task reveals a missing or ambiguous document
capability, identify the contract gap and request or propose a generator-side
change rather than inventing a private data shape.

### 4.3 Handoff contract

The generator-to-client boundary is the exported `ChartDocument` contract:

- A document has `schemaVersion` and a collection of charts.
- Each chart has a stable ID, title, and series snapshots.
- Each series has a public type, ID, layer, and data in the format defined by
  its exported snapshot type.
- Timestamps, gaps, and series alignment follow generator rules.
- The client consumes complete document snapshots through its public API.

Both skills must direct agents to verify this contract against current exported
types. Handoffs should include relevant chart and series IDs, expected snapshot
type, timeline assumptions, and whether the work changes the public contract.

## 5. Sources of truth

Agents using either skill must prefer the current repository API over
remembered examples or assumptions. Inspect the installed package version and
its exports when working in a consumer repository. In this repository, consult
these sources as relevant:

1. `README.md` for public usage, setup, and documented behavior.
2. `src/generator/index.ts` for public generator exports.
3. `src/generator/core/ChartGenerator.ts` for builder behavior, validation,
   snapshot construction, and callback execution.
4. `src/generator/primitives/**/types.ts` for primitive input and snapshot
   types.
5. `src/generator/primitives/**/index.ts` for primitive normalization and
   validation.
6. `src/generator/core/chartGenerator.test.ts` for executable examples and
   edge-case behavior.
7. `src/client/index.ts` for public client exports.
8. `src/generator/client/ChartClient.ts` and
   `src/generator/client/ChartClient.test.ts` for client lifecycle, snapshot
   adaptation, events, and update behavior.

If documentation and implementation appear to disagree, verify the behavior
against the implementation and tests. Do not invent unsupported options or
promise undocumented behavior.

## 6. Required agent workflows

### 6.1 Generator workflow

1. Confirm the task is about generating a document, not implementing browser
   rendering.
2. Check package exports, generator types, and relevant primitive source.
3. Select the narrowest primitive that matches the data and requested visual.
4. Establish each chart's timeline and confirm all series align with it.
5. Use stable, unique chart and series IDs for documents that will be updated.
6. Keep calculations upstream when a primitive expects precomputed data.
7. Call `build()` and resolve validation errors before handing off the
   `ChartDocument`.
8. Add or update generator tests and run relevant project checks.
9. State the document contract and assumptions in a client-agent handoff when
   client work is also needed.

### 6.2 Client workflow

1. Confirm the task is about consuming or rendering a `ChartDocument`.
2. Check public client exports, `ChartClient` API, and relevant tests.
3. Verify that the input document uses exported snapshot types; do not invent a
   parallel client-only document format.
4. Implement mount, complete-snapshot update, event subscription, and cleanup
   behavior appropriate to the task.
5. Preserve the separation between snapshot adaptation and generator-side
   calculations.
6. Add or update client tests and run relevant project checks.
7. If the task requires a new snapshot field or series type, document the
   contract change and identify the generator-side work needed.

## 7. API and behavior knowledge requirements

### 7.1 Package and layer boundaries

- `open-charts/generator` exports `ChartGenerator` and generator types.
- `ChartGenerator.build()` returns a JSON-serializable chart document.
- `open-charts/client` exports the browser-side `ChartClient`.
- The package root re-exports APIs for compatibility; new examples should use
  the explicit `generator` and `client` subpaths.
- `open-charts/legacy` is for existing integrations that use the lower-level
  engine API.
- Browser examples should import `open-charts/style.css` and provide a host
  element with a defined size.
- Generator primitives are chart series and drawing features, not independent
  scale or axis primitives.
- A chart has its own timeline and price scale. `background` and `foreground`
  layers affect drawing order; they do not create extra panes or independent
  scales. Use another chart when data needs an independent price scale.

### 7.2 Timelines and data alignment

- A chart without OHLC data requires an explicit timeline when it contains
  series.
- Timelines must contain finite, strictly increasing timestamps. Documented
  usage uses Unix seconds.
- When OHLC data provides the chart timeline, scalar series, custom series,
  and both band arrays must provide the corresponding number of values.
- Additional OHLC series must have timestamps identical to the chart timeline.
- Scalar values may be numbers or `null`. Non-finite numeric values are
  normalized to `null` gaps.
- OHLCV data must contain finite fields, strictly increasing timestamps, and
  valid high/low bounds.
- Each chart has its own timeline and price scale.

### 7.3 Primitive selection guide

The generator reference must document every public primitive method on
`ChartBuilder`. Treat this table as an exhaustive inventory, and verify it
against `src/generator/core/ChartGenerator.ts` whenever the API changes.

| Builder method | Input and callback signature | Option type and source | Use and constraints |
| --- | --- | --- | --- |
| `candles(data, options?, visual?)` | `readonly OHLCV[]`; optional `(context: PrimitiveVisualContext<OHLCV>) => void` | `CandleOptions`; `src/generator/primitives/candles/types.ts` | OHLCV candlesticks. A chart may contain only one candle series. Candle timestamps must be strictly increasing and candle fields/bounds valid. |
| `bars(data, options?, visual?)` | `readonly OHLCV[]`; optional `(context: PrimitiveVisualContext<OHLCV>) => void` | `BarOptions` (alias of `CandleOptions`); `src/generator/primitives/candles/types.ts` | OHLC bars. Timestamps must match the chart timeline. Supply valid OHLCV fields; unlike `candles()`, the current `bars()` path does not perform candle-field validation. |
| `line(data, options?, visual?)` | `readonly ScalarValue[]`; optional `(context: PrimitiveVisualContext<ScalarValue>) => void` | `PrimitiveOptions`; `src/generator/primitives/shared/types.ts` | Continuous scalar series; values align by index to the chart timeline. |
| `step(data, options?, visual?)` | `readonly ScalarValue[]`; optional `(context: PrimitiveVisualContext<ScalarValue>) => void` | `PrimitiveOptions`; `src/generator/primitives/shared/types.ts` | Step-like scalar series for values that change discretely between observations. |
| `dots(data, options?, visual?)` | `readonly ScalarValue[]`; optional `(context: PrimitiveVisualContext<ScalarValue>) => void` | `PrimitiveOptions`; `src/generator/primitives/shared/types.ts` | Scalar points when individual observations should be emphasized. |
| `area(data, options?, visual?)` | `readonly ScalarValue[]`; optional `(context: PrimitiveVisualContext<ScalarValue>) => void` | `PrimitiveOptions`; `src/generator/primitives/shared/types.ts` | Filled scalar series. Check the baseline against the intended visual. |
| `histogram(data, options?, visual?)` | `readonly ScalarValue[]`; optional `(context: PrimitiveVisualContext<ScalarValue>) => void` | `PrimitiveOptions`; `src/generator/primitives/shared/types.ts` | Scalar bars. Supports `baseValue` and `negativeColor`; it is also the available way to render derived volume values, not a dedicated volume method. |
| `band(upper, lower, options?)` | Two `readonly ScalarValue[]` arrays | `BandOptions`; `src/generator/primitives/band/types.ts` | Filled region between upper and lower values. Both arrays must align with each other and the chart timeline. |
| `profile(profiles, options?)` | `readonly ProfileInstance[]` | `ProfileOptions`; `src/generator/primitives/profile/types.ts` | Precomputed price bins with range or edge placement. It does not calculate or aggregate profiles. |
| `priceLine(price, options?)` | `number` | `PriceLineOptions`; `src/generator/primitives/referenceLine/types.ts` | Horizontal price reference. Does not change automatic price scaling. |
| `timeLine(time, options?)` | `number` | `TimeLineOptions`; `src/generator/primitives/referenceLine/types.ts` | Vertical timestamp reference. It is drawn when its timestamp is in the chart's visible timeline range. |
| `custom(data, options, draw)` | `readonly ScalarValue[]`; required `(context: CustomDrawContext) => void` | `PrimitiveOptions`; `src/generator/primitives/custom/types.ts` | Custom time/value drawing. Coordinates are chart timestamps and values, not screen pixels. |

These are methods called on `ChartBuilder`, returned by
`ChartGenerator.createChart()`. Agents should use these public methods rather
than importing internal `create*Primitive` implementation functions.

#### Primitive-related callback and drawing APIs

These APIs extend a series primitive; they are not additional `ChartBuilder`
series methods and must be documented alongside their owning methods:

- The optional visual callback on candles, bars, line, step, dots, area, and
  histogram receives `PrimitiveVisualContext<TData>`. It exposes `data`,
  `times`, `indexOfTime()`, `colorAt()`, `marker()`, and `label()`.
- `custom()` receives `CustomDrawContext`, which extends that visual context
  and adds `line()`, `rectangle()`, and `timeRange()` drawing commands.
- `layer` is a series option (`background` or `foreground`); it changes drawing
  order, not chart panes or scales.

#### Source-module mapping

The primitive reference must map each implementation module to its public
builder method or methods:

| Source module | Public `ChartBuilder` method(s) |
| --- | --- |
| `src/generator/primitives/candles/` | `candles()`, `bars()` |
| `src/generator/primitives/line/` | `line()` |
| `src/generator/primitives/step/` | `step()` |
| `src/generator/primitives/dots/` | `dots()` |
| `src/generator/primitives/area/` | `area()` |
| `src/generator/primitives/histogram/` | `histogram()` |
| `src/generator/primitives/band/` | `band()` |
| `src/generator/primitives/profile/` | `profile()` |
| `src/generator/primitives/referenceLine/` | `priceLine()`, `timeLine()` |
| `src/generator/primitives/custom/` | `custom()` and its drawing commands |
| `src/generator/primitives/shared/` | Shared types, timeline validation, scalar cloning, and value-primitive helpers; not standalone chart series methods |

Whenever a primitive module or `ChartBuilder` method is added, removed, or
changed, update this inventory, the primitive reference, and the relevant
tests. Do not describe shared helper modules as public primitives.

### 7.4 Visual callbacks

Document that built-in scalar and OHLCV series can accept visual callbacks.
Callbacks can inspect aligned `data` and `times`, use `indexOfTime`, assign
per-point colors with `colorAt`, and add markers or labels.

All callback timestamps must match the series timeline exactly. Annotation
coordinates must be finite. Callbacks run during snapshot construction and
must be deterministic and free of side effects.

### 7.5 Custom drawing

Document the available drawing commands:

- `line(points, style?)` for connected time/value points, with optional
  extension where supported.
- `rectangle(options)` for a bounded price region.
- `timeRange(options)` for shading a time interval across the pane without
  changing the price scale.

Explain that custom drawing callbacks are evaluated while building the
snapshot; their output is serialized as commands. Put background-only content
on the `background` layer when appropriate.

### 7.6 Profiles

Explain range and edge placement, supported metrics (`volume`, `delta`, and
`value`), and the need for non-overlapping, valid price bins. Non-delta metrics
must not use negative bin values. Delta values may be signed and use positive
and negative colors.

The skill must explicitly warn that `profile()` renders supplied bins; it does
not aggregate OHLCV, partition bars into windows, or calculate trade-side
delta. Accurate buy/sell delta requires upstream trade-side data.

### 7.7 Client lifecycle and updates

The client reference must cover `mount()`, `update()`, `subscribe()` or
`unsubscribe()`, and `destroy()` as relevant to the task. Explain that
`update()` consumes a complete document snapshot. Agents should inspect the
current client implementation and tests before assuming which changes preserve
an existing chart engine or view state.

## 8. Examples required in the completed skills

The generator skill and references should include concise, TypeScript examples
for:

1. A chart using OHLCV candles and a comparable-value scalar overlay.
2. A scalar-only chart with an explicit timeline.
3. A band and a histogram with a baseline.
4. A visual callback adding point colors and a marker.
5. A profile containing a range placement and an edge placement.
6. Custom background shading using `timeRange` or `rectangle`.

The client skill and references should include concise examples for:

1. Mounting a valid `ChartDocument` into a sized host element.
2. Applying a complete next snapshot with `update()`.
3. Subscribing to events and cleaning up listeners and chart resources.
4. Diagnosing a document/renderer mismatch without changing generator
   semantics privately.

Examples must use the library's exported types and methods. Generator examples
must not imply that the library performs financial or statistical
calculations. Use separate charts in examples when series need independent
price scales; do not claim support for stacking or secondary scales unless the
current API explicitly provides it.

## 9. Validation and edge cases

Both skills must require verification appropriate to their scope:

- Run relevant tests and `npm run build` for code changes.
- The generator agent should verify that `build()` produces a valid snapshot
  and add tests for changed serialization or validation behavior.
- The client agent should test snapshot adaptation and lifecycle behavior.
- If a browser environment is available, mount and visually inspect the
  rendered result. Do not claim visual inspection when it was not performed.
- Do not require a render script unless one is added and maintained by the
  repository.

References should identify edge cases only when their behavior is verified,
including empty series or charts, single-point timelines, null and non-finite
scalar values, negative histogram values, and profile validation. Do not
invent limits for series counts, label lengths, or performance without support
in the current API.

## 10. Quality and maintenance requirements

- Write all skill and reference text in English.
- Use portable Markdown and standard skill frontmatter; do not require
  OpenCode-specific tools, metadata, or runtime behavior.
- Treat `.agents/skills/` as the canonical source and explain how to load or
  install the same skill directory in agents with different discovery paths.
- Keep each frontmatter `name` lowercase kebab-case and identical to its
  containing skill directory name.
- Keep each skill's activation description specific to its role.
- Keep examples consistent with the currently exported API.
- Keep each `SKILL.md` concise; move extensive reference material into that
  skill's `references/` directory.
- Keep generator instructions independent of client implementation details and
  client instructions independent of primitive authoring details.
- Link to repository files using paths relative to the repository root or
  skill directory as appropriate.
- Avoid duplicating large portions of `README.md` or source code.
- When the public document contract changes, update both skill references and
  relevant generator/client tests.
- Prefer tests and type checking over relying on illustrative examples alone.

## 11. Acceptance criteria

The skills are ready when:

- They use portable `SKILL.md` directories and standard frontmatter, with no
  OpenCode-only dependency.
- The canonical `.agents/skills/` location and alternative discovery-path
  handling are documented.
- Each skill's `name` is lowercase kebab-case and matches its directory name.
- Each description clearly signals its own activation conditions.
- A generator-only agent can build and validate a document without being
  instructed to implement `ChartClient`.
- A client-only agent can consume and render a document without being
  instructed to calculate or reconstruct generator data.
- Both skills agree on the exported `ChartDocument` handoff contract.
- The generator inventory covers every `ChartBuilder` method and maps every
  `src/generator/primitives/` module to its public method or explicitly marks it
  as shared internal support.
- Generator references document each primitive's signature, option type, and
  verified constraints.
- Client references cover the public client lifecycle and snapshot behavior.
- The documented timeline, alignment, serialization, callback, and profile
  constraints match the implementation.
- All included code examples are consistent with repository types and tests.
- Agents know when a contract change requires coordinated generator and client
  work.
