export type IndicatorVisualKind = "line" | "step" | "dots";

/** JSON-serializable drawing options for a scalar chart indicator. */
export interface IndicatorVisual {
  kind?: IndicatorVisualKind;
  color?: string;
  lineWidth?: number;
  layer?: "background" | "foreground";
  priceTagColor?: string;
  /** Omit or use "price" for the OHLC chart; other IDs create/group a pane. */
  paneId?: string;
}

export interface IndicatorVisualEntry {
  name: string;
  timeframe: string;
  visual: IndicatorVisual;
}

export declare const INDICATOR_VISUAL_TYPE_DECLARATIONS: string;

/** Validates and returns a normalized, serializable indicator visual config. */
export declare function parseIndicatorVisual(
  value: unknown,
): IndicatorVisual;
