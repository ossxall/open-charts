---
name: Open Charts Client
description: Use when implementing or debugging browser-side mounting, updating, event handling, rendering adaptation, or cleanup with open-charts ChartClient. Do not use for authoring ChartGenerator primitives or calculating chart data.
---

# Open Charts Client

Use this skill only for the browser-side consumer. `ChartClient` mounts and
updates complete `ChartDocument` snapshots; generator data preparation and
primitive selection belong to the separate `open-charts-generator` skill.

## Workflow

1. Confirm the task concerns browser rendering or client lifecycle. Inspect the
   installed `open-charts` version and package exports in consumer projects.
2. Read `references/client-lifecycle.md` for public use and lifecycle behavior.
   Read `references/snapshot-adapter.md` when changing snapshot-to-engine
   mapping.
3. Use `ChartClient` from `open-charts/client` and the exported
   `ChartDocument` type. Do not create a private parallel document format.
4. Treat `update()` input as a complete snapshot. Preserve the public
   generator/client boundary; do not recalculate or silently repair data in the
   client.
5. Add or update client tests. Run `npm test` and `npm run build` for repository
   code changes.
6. If a requested behavior needs a new snapshot field or series type, document
   the contract change and identify the generator-side work required.
7. Visually inspect a mounted chart when a browser environment is available.
   Do not claim visual verification if it was not performed.

## Guardrails

- Keep client changes in the client layer unless the task explicitly changes
  the shared `ChartDocument` contract.
- Check current types, implementation, and tests before assuming a series is
  supported or an update preserves the mounted engine.
- Unsubscribe application listeners as well as destroying the client.
- Do not assume canvas pixels, layout, or interaction APIs are exposed through
  `ChartClient`; verify the public API before using engine internals.

