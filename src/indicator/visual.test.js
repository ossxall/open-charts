import { expect, test } from "vitest";

import { parseIndicatorVisual } from "./visual.js";

test("parses histogram and area visual options", () => {
  expect(parseIndicatorVisual({
    kind: "bars",
    color: "#22c55e",
    negativeColor: "#ef4444",
    baseValue: 0,
  })).toEqual({
    kind: "bars",
    color: "#22c55e",
    negativeColor: "#ef4444",
    baseValue: 0,
  });

  expect(parseIndicatorVisual({
    kind: "area",
    color: "#3b82f6",
    fillOpacity: 0.25,
  })).toEqual({
    kind: "area",
    color: "#3b82f6",
    fillOpacity: 0.25,
  });
});

test.each([
  [{ kind: "line", baseValue: 0 }, /baseValue/],
  [{ kind: "area", fillOpacity: 1.1 }, /fillOpacity/],
  [{ kind: "line", negativeColor: "red" }, /negativeColor/],
])("rejects invalid visual options %j", (visual, error) => {
  expect(() => parseIndicatorVisual(visual)).toThrow(error);
});

test.each(["paneId", "fillBetween"])(
  "rejects unsupported visual option '%s'",
  (key) => {
    expect(() => parseIndicatorVisual({ [key]: "unsupported" })).toThrow(
      `visual option '${key}' is not supported`,
    );
  },
);
