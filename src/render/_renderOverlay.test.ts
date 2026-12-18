import { expect, test, vi } from "vitest";
import type { ChartEngine } from "../core/ChartEngine";
import { _renderOverlay } from "./_renderOverlay";

vi.mock("../ui/_updateIndicatorLegend", () => ({
  _updateIndicatorLegend: vi.fn(),
}));

import { _updateIndicatorLegend } from "../ui/_updateIndicatorLegend";

test("shows the latest indicator values before the cursor enters the chart", () => {
  const engine = {
    ctxOMain: { clearRect: vi.fn() },
    panes: { main: { w: 100, h: 100 } },
    core: { visiblePriceRange: () => ({ lo: 0, hi: 1 }) },
    _liveMode: false,
    hasData: true,
    mouse: { inside: false },
    crosshairPlusButton: null,
    linkedCrosshairIndex: null,
    data: [{ time: 1 }, { time: 2 }],
  } as unknown as ChartEngine;

  _renderOverlay(engine);

  expect(_updateIndicatorLegend).toHaveBeenCalledWith(engine, 1);
});
