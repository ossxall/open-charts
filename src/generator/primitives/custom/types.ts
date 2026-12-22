import type {
  PrimitiveVisualContext,
  PrimitiveVisualSnapshot,
  ScalarValue,
  SnapshotSeriesBase,
  ValuePoint,
} from "../shared/types";

export interface CustomDrawPoint {
  time: number;
  value: number;
}

export interface CustomLineCommand {
  type: "line";
  points: readonly (CustomDrawPoint | null)[];
  color: string;
  lineWidth: number;
}

export interface CustomDrawContext
  extends PrimitiveVisualContext<ScalarValue> {
  /** Add a line using time/value coordinates, never screen pixels. */
  line(
    points: readonly (CustomDrawPoint | null)[],
    style?: { color?: string; lineWidth?: number },
  ): void;
}

export interface CustomSeriesSnapshot extends SnapshotSeriesBase {
  type: "custom";
  priceTagColor: string;
  data: readonly ValuePoint[];
  commands: readonly CustomLineCommand[];
  visual?: PrimitiveVisualSnapshot;
}
