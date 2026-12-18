import type { ChartEngine } from "./ChartEngine";

/**
 * Applies configured values as CSS custom properties
 * to this chart instance's root element.
 */
export function _loadCssVariables(engine: ChartEngine): void {
  const root: HTMLElement = engine.rootEl;

  // Colors
  if (engine.options.colors) {
    Object.entries(engine.options.colors).forEach(([key, value]) => {
      root.style.setProperty(`--${key}`, value);
    });
  }

  // Typography
  const { fontSizeLarge, fontSizeNormal, fontSizeSmall, fontFamily } =
    engine.options;

  if (fontSizeLarge) {
    root.style.setProperty("--fontSizeLarge", fontSizeLarge);
  }

  if (fontSizeNormal) {
    root.style.setProperty("--fontSizeNormal", fontSizeNormal);
  }

  if (fontSizeSmall) {
    root.style.setProperty("--fontSizeSmall", fontSizeSmall);
  }

  if (fontFamily) {
    root.style.setProperty("--fontFamily", fontFamily);
  }
}
