import type {
  PrimitiveVisualSnapshot,
  SnapshotSeriesBase,
} from "../shared/types";

export interface OHLCV {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CandleOptions {
  id?: string;
  label?: string;
  bullColor?: string;
  bearColor?: string;
  layer?: "background" | "foreground";
}

export type BarOptions = CandleOptions;

export interface CandleSeriesSnapshot extends SnapshotSeriesBase {
  type: "candles";
  bullColor: string;
  bearColor: string;
  data: readonly OHLCV[];
  visual?: PrimitiveVisualSnapshot;
}

export interface BarSeriesSnapshot extends SnapshotSeriesBase {
  type: "bars";
  bullColor: string;
  bearColor: string;
  data: readonly OHLCV[];
  visual?: PrimitiveVisualSnapshot;
}
