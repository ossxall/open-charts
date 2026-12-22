import { expect, test } from "vitest";
import * as publicApi from "./index";
import * as legacyApi from "./legacy";

test("the package root exposes the generator API", () => {
  expect(publicApi.ChartBuilder).toBeDefined();
  expect(publicApi.ChartClient).toBeDefined();
  expect(publicApi.ChartGenerator).toBeDefined();
  expect("createChart" in publicApi).toBe(false);
  expect("createIndicatorSeries" in publicApi).toBe(false);
});

test("the legacy entry point preserves the engine API", () => {
  expect(legacyApi.ChartGenerator).toBeDefined();
  expect(legacyApi.createChart).toBeDefined();
  expect(legacyApi.createIndicatorSeries).toBeDefined();
});
