export type ScalarValue = number | null;
export type PrimitiveKind = "line" | "step" | "dots" | "area" | "histogram";

export interface PrimitiveOptions {
  id?: string;
  label?: string;
  color?: string;
  layer?: "background" | "foreground";
  priceTagColor?: string;
  lineWidth?: number;
  baseValue?: number;
  negativeColor?: string;
}

export interface ValuePoint {
  time: number;
  value: ScalarValue;
  /** Runtime adapters may attach the serialized per-point color override. */
  color?: string;
}

export type PrimitiveMarkerShape = "circle" | "diamond" | "arrowUp" | "arrowDown";

export interface PrimitiveMarkerOptions {
  time: number;
  value: number;
  shape?: PrimitiveMarkerShape;
  color?: string;
  label?: string;
}

export interface PrimitiveLabelOptions {
  time: number;
  value: number;
  text: string;
  color?: string;
}

export interface PrimitivePointColor {
  time: number;
  color: string;
}

export interface PrimitiveMarkerAnnotation {
  type: "marker";
  time: number;
  value: number;
  shape: PrimitiveMarkerShape;
  color: string;
  label?: string;
}

export interface PrimitiveLabelAnnotation {
  type: "label";
  time: number;
  value: number;
  text: string;
  color: string;
}

export type PrimitiveVisualAnnotation =
  | PrimitiveMarkerAnnotation
  | PrimitiveLabelAnnotation;

/** JSON-serializable visual overrides produced by a primitive callback. */
export interface PrimitiveVisualSnapshot {
  pointColors: readonly PrimitivePointColor[];
  annotations: readonly PrimitiveVisualAnnotation[];
}

export interface PrimitiveVisualContext<TData> {
  /** Read-only copy of this primitive's input data. */
  readonly data: readonly TData[];
  /** Read-only chart timeline aligned with `data`. */
  readonly times: readonly number[];
  /** Returns the data index for an exact chart timestamp, if it exists. */
  indexOfTime(time: number): number | undefined;
  /** Override the color of the datum at this timestamp. */
  colorAt(time: number, color: string): void;
  /** Add a marker at a timestamp/value coordinate. */
  marker(options: PrimitiveMarkerOptions): void;
  /** Add a text label at a timestamp/value coordinate. */
  label(options: PrimitiveLabelOptions): void;
}

export interface SnapshotSeriesBase {
  id: string;
  label: string;
  color: string;
  layer: "background" | "foreground";
}

export interface ValueSeriesSnapshot extends SnapshotSeriesBase {
  type: PrimitiveKind;
  priceTagColor: string;
  lineWidth: number;
  baseValue: number;
  negativeColor: string;
  data: readonly ValuePoint[];
  visual?: PrimitiveVisualSnapshot;
}
