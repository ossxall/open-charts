// OPEN-CHARTS
// Copyright (C) 2026 Juan José Caballero Rey
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation version 3 of the License.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.

import { OPEN_CHARTS_COLORS } from "../../../shared/theme/colors";

export const PRICE_SCALE_W: number = 72;
export const MIN_BAR_W: number = 1;
export const MAX_BAR_W: number = 40;
export const DEFAULT_BAR_W: number = 7;
export const SCROLL_ZOOM_FACTOR: number = 0.1;

export const PRICE_TAG_HEIGHT = 18;
export const PRICE_SCALE_PADDING = 8;
export const PRICE_SCALE_BORDER = 1;

export interface ChartColors {
  bg: string;
  bg2: string;
  bg3: string;

  grid: string;
  gridAlt: string;

  text: string;
  textDim: string;

  bull: string;
  bear: string;

  bullDim: string;
  bearDim: string;

  line: string;

  area1: string;
  area2: string;

  ma: string;

  bb: string;
  bbFill: string;

  cross: string;
  crossPt: string;

  vol: string;
  volBull: string;
  volBear: string;

  accent: string;
}

export interface ChartOptions {
  legend: string;
  showLegend: boolean;
  /** Text displayed as a centered chart watermark. */
  watermark: string;
  /** Whether the watermark is enabled. */
  showWatermark: boolean;
  /** Whether to keep the watermark visible when the chart has data. */
  watermarkAlwaysVisible: boolean;
  rightPadBars: number;
  barWidth: number;
  minBarWidth: number;
  maxBarWidth: number;
  zoomFactor: number;
  colors: ChartColors;
  priceScaleWidth: number;
  fontSizeLarge: string;
  fontSizeNormal: string;
  fontSizeSmall: string;
  fontFamily: string;
}

export const DEFAULT_OPTIONS: ChartOptions = {
  legend: "CHART",
  showLegend: true,
  watermark: "",
  showWatermark: true,
  watermarkAlwaysVisible: false,
  rightPadBars: 20,
  barWidth: DEFAULT_BAR_W,
  minBarWidth: MIN_BAR_W,
  maxBarWidth: MAX_BAR_W,
  zoomFactor: SCROLL_ZOOM_FACTOR,
  priceScaleWidth: PRICE_SCALE_W,
  fontSizeLarge: "16px",
  fontSizeNormal: "12px",
  fontSizeSmall: "9px",
  fontFamily: "Inter, sans-serif",

  colors: OPEN_CHARTS_COLORS,
};
