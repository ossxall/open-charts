import type {
  PrimitiveVisualSnapshot,
  SnapshotSeriesBase,
} from "../shared/types";

export type ProfileMetric = "volume" | "delta" | "value";

export interface ProfileBin {
  /** Inclusive lower price bound of this bin. */
  low: number;
  /** Inclusive upper price bound of this bin. */
  high: number;
  /** Precomputed volume, delta, or other selected metric for this bin. */
  value: number;
}

export type ProfilePlacement =
  | {
      type: "range";
      startTime: number;
      endTime: number;
      /** Which edge the bars grow from. Defaults to the range's left edge. */
      align?: "left" | "right";
    }
  | {
      type: "edge";
      /** Pin the profile to the chart pane's left or right edge. Defaults to right. */
      side?: "left" | "right";
    };

export interface ProfileInstance {
  id?: string;
  bins: readonly ProfileBin[];
  placement: ProfilePlacement;
  metric?: ProfileMetric;
  color?: string;
  positiveColor?: string;
  negativeColor?: string;
}

export interface ProfileOptions {
  id?: string;
  label?: string;
  color?: string;
  positiveColor?: string;
  negativeColor?: string;
  layer?: "background" | "foreground";
  /** Maximum width, in pixels, for edge-anchored profiles. Defaults to 140. */
  maxWidth?: number;
  /** Opacity applied to profile bars. Defaults to 0.8. */
  opacity?: number;
}

export interface ProfileTimePoint {
  time: number;
}

export interface ProfileInstanceSnapshot {
  id: string;
  bins: readonly ProfileBin[];
  placement: ProfilePlacement;
  metric: ProfileMetric;
  color: string;
  positiveColor: string;
  negativeColor: string;
}

export interface ProfileSeriesSnapshot extends SnapshotSeriesBase {
  type: "profile";
  maxWidth: number;
  opacity: number;
  profiles: readonly ProfileInstanceSnapshot[];
  /** Timeline points keep this drawing primitive aligned with chart series. */
  data: readonly ProfileTimePoint[];
  visual?: PrimitiveVisualSnapshot;
}
