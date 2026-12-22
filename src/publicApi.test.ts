import { expect, test } from "vitest";
import * as publicApi from "./index";
import * as generatorApi from "./generator";
import * as clientApi from "./client";
import * as legacyApi from "./legacy";

test("the package root exposes the generator API", () => {
  expect(publicApi.ChartBuilder).toBeDefined();
  expect(publicApi.ChartGenerator).toBeDefined();
  expect(publicApi.ChartClient).toBeDefined();
  expect("createChart" in publicApi).toBe(false);
  expect("createIndicatorSeries" in publicApi).toBe(false);
});

test("the generator entry point does not expose the browser client", () => {
  expect(generatorApi.ChartBuilder).toBeDefined();
  expect(generatorApi.ChartGenerator).toBeDefined();
  expect("ChartClient" in generatorApi).toBe(false);
});

test("the client entry point exposes only the browser client", () => {
  expect(clientApi.ChartClient).toBeDefined();
  expect("ChartGenerator" in clientApi).toBe(false);
});

test("the legacy entry point preserves the engine API", () => {
  expect("ChartGenerator" in legacyApi).toBe(false);
  expect(legacyApi.createChart).toBeDefined();
  expect(legacyApi.createIndicatorSeries).toBeDefined();
});
