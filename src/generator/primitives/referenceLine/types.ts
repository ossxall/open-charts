import type { SnapshotSeriesBase } from "../shared/types";

export type ReferenceLineStyle = "solid" | "dashed" | "dotted";

export interface ReferenceLineOptions {
  id?: string;
  /** Optional text displayed beside the reference line. */
  label?: string;
  color?: string;
  layer?: "background" | "foreground";
  lineWidth?: number;
  lineStyle?: ReferenceLineStyle;
}

export interface PriceLineOptions extends ReferenceLineOptions {
  /** Show the price value as a tag on the price axis. Defaults to true. */
  axisLabel?: boolean;
}

export interface TimeLineOptions extends ReferenceLineOptions {}

export interface ReferenceLinePoint {
  time: number;
}

export interface PriceLineSeriesSnapshot extends SnapshotSeriesBase {
  type: "priceLine";
  price: number;
  text?: string;
  lineWidth: number;
  lineStyle: ReferenceLineStyle;
  axisLabel: boolean;
  data: readonly ReferenceLinePoint[];
}

export interface TimeLineSeriesSnapshot extends SnapshotSeriesBase {
  type: "timeLine";
  time: number;
  text?: string;
  lineWidth: number;
  lineStyle: ReferenceLineStyle;
  data: readonly ReferenceLinePoint[];
}
