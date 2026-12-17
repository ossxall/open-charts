const VISUAL_KINDS = new Set(["line", "step", "dots"]);
const VISUAL_LAYERS = new Set(["background", "foreground"]);
const VISUAL_KEYS = new Set([
  "kind",
  "color",
  "lineWidth",
  "layer",
  "priceTagColor",
]);
const CSS_COLOR_PATTERN =
  /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|[a-z]{1,24})$/i;

/**
 * TypeScript declaration text for sandboxed indicator source editors.
 * Keep the editor-facing contract beside the runtime parser.
 */
export const INDICATOR_VISUAL_TYPE_DECLARATIONS = `
type BacktestIndicatorVisualKind = "line" | "step" | "dots";
interface BacktestIndicatorVisual {
  kind?: BacktestIndicatorVisualKind;
  color?: string;
  lineWidth?: number;
  layer?: "background" | "foreground";
  priceTagColor?: string;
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
    throw new Error("visual kind must be line, step or dots");
  }

  for (const key of ["color", "priceTagColor"]) {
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

  return {
    ...(value.kind === undefined ? {} : { kind: value.kind }),
    ...(value.color === undefined ? {} : { color: value.color }),
    ...(value.lineWidth === undefined ? {} : { lineWidth: value.lineWidth }),
    ...(value.layer === undefined ? {} : { layer: value.layer }),
    ...(value.priceTagColor === undefined
      ? {}
      : { priceTagColor: value.priceTagColor }),
  };
}
