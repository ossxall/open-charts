import { expect, test, vi } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import type { ChartOptions } from "./config";
import { _loadCssVariables } from "./_loadCssVariables";

test("applies CSS variables to this chart root only", () => {
  const setProperty = vi.fn();
  const engine = {
    rootEl: { style: { setProperty } },
    options: {
      colors: { bg: "#101010" },
      fontSizeLarge: "16px",
      fontSizeNormal: "14px",
      fontSizeSmall: "12px",
      fontFamily: "Inter",
    } as ChartOptions,
  } as unknown as ChartEngine;

  _loadCssVariables(engine);

  expect(setProperty).toHaveBeenCalledWith("--bg", "#101010");
  expect(setProperty).toHaveBeenCalledWith("--fontSizeLarge", "16px");
  expect(setProperty).toHaveBeenCalledWith("--fontSizeNormal", "14px");
  expect(setProperty).toHaveBeenCalledWith("--fontSizeSmall", "12px");
  expect(setProperty).toHaveBeenCalledWith("--fontFamily", "Inter");
});
