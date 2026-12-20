export type IndicatorVisualKind = "line" | "step" | "dots" | "bars" | "area";

/** JSON-serializable drawing options for a scalar chart indicator. */
export interface IndicatorVisual {
  kind?: IndicatorVisualKind;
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

export interface IndicatorVisualEntry {
  name: string;
  timeframe: string;
  visual: IndicatorVisual;
}

export declare const INDICATOR_VISUAL_TYPE_DECLARATIONS: string;

/** Returns whether a pane ID targets the main OHLC chart. */
/** Validates and returns a normalized, serializable indicator visual config. */
export declare function parseIndicatorVisual(
  value: unknown,
): IndicatorVisual;
