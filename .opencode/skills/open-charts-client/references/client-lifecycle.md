# ChartClient lifecycle

Use `ChartClient` for browser-side mounting, complete-snapshot updates, event
forwarding, and cleanup. The public entry point is `open-charts/client`.

## Public exports

```ts
import { ChartClient } from "open-charts/client";
import type {
  ChartClientEvent,
  ChartClientEventListener,
} from "open-charts/client";
import type { ChartDocument } from "open-charts/generator";
import "open-charts/style.css";
```

The chart host needs a defined width and height. Import the stylesheet once
from the application entry point.

## Mount, update, and destroy

```ts
const host = document.querySelector<HTMLElement>("#chart");
if (!host) throw new Error("Chart host not found");

const client = new ChartClient();
client.mount(host, chartDocument);

// Supply a complete next ChartDocument, not a partial chart or data patch.
client.update(nextChartDocument);

client.destroy();
```

- `mount(container, document)` destroys any charts already managed by this
  client, stores the new container, and applies the document.
- `update(document)` throws if the client has not been mounted. It reconciles
  the set of chart IDs and applies the full document snapshot.
- Charts absent from the next document are destroyed and removed. New chart IDs
  are mounted.
- A structurally compatible chart is updated in place. If its structural
  series signature changes, its engine is replaced. Consult
  `snapshot-adapter.md` and current implementation/tests before relying on
  specific fields being structural.
- Compatible updates preserve the user's viewport where possible. Do not
  assume a structural replacement preserves it.
- `destroy()` unsubscribes from chart engines, destroys them, clears the host's
  children, and releases the stored container.

## Events and listener cleanup

`subscribe(listener)` returns a function that removes that listener.
`unsubscribe(listener)` removes it directly. Events are shaped as
`{ chartId, event }`, so a single client can manage multiple charts.

```ts
const unsubscribe = client.subscribe(({ chartId, event }) => {
  console.log("Chart event", chartId, event);
});

client.mount(host, chartDocument);
client.update(nextChartDocument);

unsubscribe();
client.destroy();
```

`destroy()` cleans up chart-engine subscriptions but does not remove listeners
registered on the `ChartClient` itself. Call each returned unsubscribe function
or `client.unsubscribe(listener)` when the application listener is no longer
needed. Client listener exceptions are caught and logged by the client.

## Checks

- Use `src/client/index.ts` to verify public exports.
- Use `src/generator/client/ChartClient.ts` for implementation details.
- Use `src/generator/client/ChartClient.test.ts` for lifecycle and adapter
  examples.
- `npm test` runs the project test suite; `npm run build` checks package
  output.
- Tests use a mocked chart engine. If browser visuals matter and a browser
  environment is available, also mount and inspect the rendered result.

