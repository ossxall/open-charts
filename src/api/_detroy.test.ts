import { expect, test, vi } from "vitest";
import type { ChartEngine } from "../core/types";
import { _destroy } from "./_detroy";

test("destroy removes only its owned root element", () => {
  const remove = vi.fn();
  const hostChild = {} as HTMLElement;
  const host = { children: [hostChild] };
  const engine = {
    _running: true,
    _rafId: 0,
    _abortController: new AbortController(),
    _resizeObserver: null,
    _drawingModules: new Map(),
    area: host,
    rootEl: { remove },
    _series: new Map(),
  } as unknown as ChartEngine;

  _destroy(engine);

  expect(engine._running).toBe(false);
  expect(remove).toHaveBeenCalledOnce();
  expect(host.children).toEqual([hostChild]);
  expect(engine._series.size).toBe(0);
});
