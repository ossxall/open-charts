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
  extend?: "left" | "right" | "both";
}

export interface CustomRectangleCommand {
  type: "rectangle";
  startTime: number;
  endTime: number;
  topValue: number;
  bottomValue: number;
  color: string;
  fillOpacity: number;
  lineWidth: number;
}

export interface CustomTimeRangeCommand {
  type: "timeRange";
  startTime: number;
  endTime: number;
  color: string;
  opacity: number;
}

export type CustomDrawCommand =
  | CustomLineCommand
  | CustomRectangleCommand
  | CustomTimeRangeCommand;

export interface CustomRectangleOptions {
  startTime: number;
  endTime: number;
  topValue: number;
  bottomValue: number;
  color?: string;
  fillOpacity?: number;
  lineWidth?: number;
}

export interface CustomTimeRangeOptions {
  startTime: number;
  endTime: number;
  color?: string;
  opacity?: number;
}

export interface CustomDrawContext
  extends PrimitiveVisualContext<ScalarValue> {
  /** Add a line using time/value coordinates, never screen pixels. */
  line(
    points: readonly (CustomDrawPoint | null)[],
    style?: {
      color?: string;
      lineWidth?: number;
      extend?: "left" | "right" | "both";
    },
  ): void;
  /** Add a filled price region bounded by chart timestamps and values. */
  rectangle(options: CustomRectangleOptions): void;
  /** Shade a time interval across the full chart pane without changing its price scale. */
  timeRange(options: CustomTimeRangeOptions): void;
}

export interface CustomSeriesSnapshot extends SnapshotSeriesBase {
  type: "custom";
  priceTagColor: string;
  data: readonly ValuePoint[];
  commands: readonly CustomDrawCommand[];
  visual?: PrimitiveVisualSnapshot;
}
