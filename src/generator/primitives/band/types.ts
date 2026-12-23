import type {
  PrimitiveVisualSnapshot,
  ScalarValue,
  SnapshotSeriesBase,
} from "../shared/types";

export interface BandOptions {
  id?: string;
  label?: string;
  color?: string;
  layer?: "background" | "foreground";
  fillOpacity?: number;
}

export interface BandPoint {
  time: number;
  upper: ScalarValue;
  lower: ScalarValue;
}

export interface BandSeriesSnapshot extends SnapshotSeriesBase {
  type: "band";
  fillOpacity: number;
  data: readonly BandPoint[];
  visual?: PrimitiveVisualSnapshot;
}
