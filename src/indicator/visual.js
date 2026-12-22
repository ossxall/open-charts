const VISUAL_KINDS = new Set(["line", "step", "dots", "bars", "area"]);
const VISUAL_LAYERS = new Set(["background", "foreground"]);
const VISUAL_KEYS = new Set([
  "kind",
  "color",
  "lineWidth",
  "layer",
  "priceTagColor",
  "baseValue",
  "negativeColor",
  "fillBetween",
  "fillOpacity",
  "paneId",
]);
const CSS_COLOR_PATTERN =
  /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|[a-z]{1,24})$/i;
const PANE_ID_PATTERN = /^[a-z][a-z0-9_-]{0,31}$/i;

/**
 * TypeScript declaration text for sandboxed indicator source editors.
 * Keep the editor-facing contract beside the runtime parser.
 */
export const INDICATOR_VISUAL_TYPE_DECLARATIONS = `
type BacktestIndicatorVisualKind = "line" | "step" | "dots" | "bars" | "area";
interface BacktestIndicatorVisual {
  kind?: BacktestIndicatorVisualKind;
  color?: string;
  lineWidth?: number;
  layer?: "background" | "foreground";
  priceTagColor?: string;
  /** Baseline for bars and unpaired area fills; defaults to zero. */
  baseValue?: number;
  /** Optional color for bars whose value is below baseValue. */
  negativeColor?: string;
  /** For area fills, shade between this indicator and the named indicator. */
  fillBetween?: string;
  /** Area fill opacity in the range [0, 1]; defaults to 0.2. */
  fillOpacity?: number;
  /** Omit or use "price" for the OHLC chart; other IDs create/group a pane. */
  paneId?: string;
}
`;

/**
 * Parses the serializable visual contract shared by OpenCharts adapters.
 *
 * This module intentionally has no DOM, Canvas, or chart-engine dependencies
 * so it can also be used by server-side indicator validators.
 */
export function parseIndicatorVisual(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("visual must be an object");
  }

  for (const key of Object.keys(value)) {
    if (!VISUAL_KEYS.has(key)) {
      throw new Error(`visual option '${key}' is not supported`);
    }
  }

  if (value.kind !== undefined && !VISUAL_KINDS.has(value.kind)) {
    throw new Error("visual kind must be line, step, dots, bars or area");
  }

  for (const key of ["color", "priceTagColor", "negativeColor"]) {
    const color = value[key];
    if (
      color !== undefined &&
      (typeof color !== "string" ||
        color.length > 32 ||
        !CSS_COLOR_PATTERN.test(color))
    ) {
      throw new Error(
        `visual ${key} must be a CSS color keyword or hex color`,
      );
    }
  }

  if (
    value.lineWidth !== undefined &&
    (typeof value.lineWidth !== "number" ||
      !Number.isFinite(value.lineWidth) ||
      value.lineWidth < 0.5 ||
      value.lineWidth > 8)
  ) {
    throw new Error("visual lineWidth must be between 0.5 and 8");
  }

  if (value.layer !== undefined && !VISUAL_LAYERS.has(value.layer)) {
    throw new Error("visual layer must be background or foreground");
  }

  if (
    value.baseValue !== undefined &&
    (typeof value.baseValue !== "number" || !Number.isFinite(value.baseValue))
  ) {
    throw new Error("visual baseValue must be a finite number");
  }

  if (
    value.negativeColor !== undefined &&
    value.kind !== "bars"
  ) {
    throw new Error("visual negativeColor is only supported for bars");
  }

  if (
    value.fillBetween !== undefined &&
    (value.kind !== "area" ||
      typeof value.fillBetween !== "string" ||
      !value.fillBetween.trim())
  ) {
    throw new Error("visual fillBetween requires an area and an indicator name");
  }

  if (
    value.fillOpacity !== undefined &&
    (value.kind !== "area" ||
      typeof value.fillOpacity !== "number" ||
      !Number.isFinite(value.fillOpacity) ||
      value.fillOpacity < 0 ||
      value.fillOpacity > 1)
  ) {
    throw new Error("visual fillOpacity must be between 0 and 1 for areas");
  }

  if (
    value.baseValue !== undefined &&
    value.kind !== "bars" &&
    value.kind !== "area"
  ) {
    throw new Error("visual baseValue is only supported for bars and areas");
  }

  if (
    value.paneId !== undefined &&
    (typeof value.paneId !== "string" ||
      !PANE_ID_PATTERN.test(value.paneId))
  ) {
    throw new Error(
      "visual paneId must start with a letter and contain only letters, numbers, underscores or hyphens (max 32 characters)",
    );
  }

  return {
    ...(value.kind === undefined ? {} : { kind: value.kind }),
    ...(value.color === undefined ? {} : { color: value.color }),
    ...(value.lineWidth === undefined ? {} : { lineWidth: value.lineWidth }),
    ...(value.layer === undefined ? {} : { layer: value.layer }),
    ...(value.priceTagColor === undefined
      ? {}
      : { priceTagColor: value.priceTagColor }),
    ...(value.baseValue === undefined ? {} : { baseValue: value.baseValue }),
    ...(value.negativeColor === undefined
      ? {}
      : { negativeColor: value.negativeColor }),
    ...(value.fillBetween === undefined
      ? {}
      : { fillBetween: value.fillBetween }),
    ...(value.fillOpacity === undefined
      ? {}
      : { fillOpacity: value.fillOpacity }),
    ...(value.paneId === undefined ? {} : { paneId: value.paneId }),
  };
}
