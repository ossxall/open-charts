import { expect, test } from "vitest";
import type { ChartEngine } from "./ChartEngine";
import { _updateWatermark } from "./_updateWatermark";

function createEngine(
  options: {
    watermark: string;
    showWatermark: boolean;
    watermarkAlwaysVisible: boolean;
  },
  hasData: boolean,
) {
  const watermarkDiv = {
    textContent: "",
    style: { right: "" },
    hidden: true,
  };
  const engine = {
    options: { ...options, priceScaleWidth: 72 },
    hasData,
    watermarkDiv,
  } as unknown as ChartEngine;

  return { engine, watermarkDiv };
}

test("shows the watermark by default only when the chart has no data", () => {
  const { engine, watermarkDiv } = createEngine(
    {
      watermark: "No data",
      showWatermark: true,
      watermarkAlwaysVisible: false,
    },
    false,
  );

  _updateWatermark(engine);

  expect(watermarkDiv.textContent).toBe("No data");
  expect(watermarkDiv.style.right).toBe("72px");
  expect(watermarkDiv.hidden).toBe(false);

  engine.hasData = true;
  _updateWatermark(engine);

  expect(watermarkDiv.hidden).toBe(true);
});

test("keeps the watermark visible when configured to always show", () => {
  const { engine, watermarkDiv } = createEngine(
    {
      watermark: "BTC/USD",
      showWatermark: true,
      watermarkAlwaysVisible: true,
    },
    true,
  );

  _updateWatermark(engine);

  expect(watermarkDiv.textContent).toBe("BTC/USD");
  expect(watermarkDiv.hidden).toBe(false);
});

test("can disable the watermark even when text is configured", () => {
  const { engine, watermarkDiv } = createEngine(
    {
      watermark: "BTC/USD",
      showWatermark: false,
      watermarkAlwaysVisible: true,
    },
    false,
  );

  _updateWatermark(engine);

  expect(watermarkDiv.hidden).toBe(true);
});

test("hides the watermark when its text is empty", () => {
  const { engine, watermarkDiv } = createEngine(
    {
      watermark: "",
      showWatermark: true,
      watermarkAlwaysVisible: true,
    },
    false,
  );

  _updateWatermark(engine);

  expect(watermarkDiv.hidden).toBe(true);
});
