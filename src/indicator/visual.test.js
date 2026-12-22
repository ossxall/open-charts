import { expect, test } from "vitest";

import { parseIndicatorVisual } from "./visual.js";

test("parses histogram and area visual options", () => {
  expect(parseIndicatorVisual({
    kind: "bars",
    color: "#22c55e",
    negativeColor: "#ef4444",
    baseValue: 0,
    paneId: "macd",
  })).toEqual({
    kind: "bars",
    color: "#22c55e",
    negativeColor: "#ef4444",
    baseValue: 0,
    paneId: "macd",
  });

  expect(parseIndicatorVisual({
    kind: "area",
    color: "#3b82f6",
    fillBetween: "lower-band",
    fillOpacity: 0.25,
    paneId: "bands",
  })).toEqual({
    kind: "area",
    color: "#3b82f6",
    fillBetween: "lower-band",
    fillOpacity: 0.25,
    paneId: "bands",
  });
});

test.each([
  [{ kind: "line", baseValue: 0 }, /baseValue/],
  [{ kind: "area", fillBetween: "" }, /fillBetween/],
  [{ kind: "area", fillOpacity: 1.1 }, /fillOpacity/],
  [{ kind: "line", negativeColor: "red" }, /negativeColor/],
])("rejects invalid visual options %j", (visual, error) => {
  expect(() => parseIndicatorVisual(visual)).toThrow(error);
});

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
