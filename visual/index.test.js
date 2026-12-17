import { expect, test } from "vitest";

import { parseIndicatorVisual } from "./index.js";

test("parses an indicator pane id", () => {
  expect(parseIndicatorVisual({ paneId: "macd-4h" })).toEqual({
    paneId: "macd-4h",
  });
});

test.each(["", "macd pane", "4h", "x".repeat(33)])(
  "rejects invalid indicator pane id %j",
  (paneId) => {
    expect(() => parseIndicatorVisual({ paneId })).toThrow(/paneId/);
  },
);
