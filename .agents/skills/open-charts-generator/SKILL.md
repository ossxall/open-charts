---
name: open-charts-generator
description: Use when creating or changing chart documents with open-charts ChartGenerator, choosing or composing its primitives, aligning data and timelines, or adding generator callbacks and custom drawings. Do not use for ChartClient rendering or browser lifecycle work.
---

# Open Charts Generator

Use this skill only for the document-generation layer. The output of
`ChartGenerator` is a serializable `ChartDocument`; browser rendering and
resource lifecycle belong to the separate `open-charts-client` skill.

## Workflow

1. Confirm the project uses `open-charts`. In a consumer project, inspect its
   installed version and package exports. In this repository, use `package.json`
   and `src/generator/index.ts`.
2. Read `references/primitives.md` before selecting or configuring a primitive.
   Verify details against `README.md`, exported types, implementation, and tests.
3. Identify the data, units, timeline, gaps, and intended comparison. Choose a
   primitive whose value domain and scale match that intent.
4. Build charts and series with stable, unique IDs. Align every series to its
   chart timeline; precompute indicators and profile bins upstream.
5. Call `build()` and fix validation errors. Add or update generator tests for
   nontrivial serialization or validation changes.
6. Run `npm test` and `npm run build` for repository code changes.
7. If a separate client task follows, hand off the `ChartDocument` contract,
   chart/series IDs, snapshot types, timeline assumptions, and any contract
   changes. Do not implement `ChartClient` as part of a generator-only task.

## Guardrails

- Use the public `ChartBuilder` methods; do not import internal
  `create*Primitive` helpers.
- Do not invent methods, option fields, scales, panes, stacking, or calculations.
- A `background` or `foreground` layer controls drawing order; it does not make
  another pane or price scale.
- Use a separate chart when a series needs an independent price scale.
- Do not silently fill missing observations or change financial values. The
  generator normalizes non-finite scalar inputs to `null` gaps.
- `profile()` renders supplied bins; it does not calculate them.
- Keep visual and custom-drawing callbacks deterministic and side-effect-free.

