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

  colors: {
    // Openstrategy dark surfaces: chart pane, canvas and floating elements.
    bg: "#0e101a",
    bg2: "#0e101a",
    bg3: "rgb(24 27 39 / 0.92)",

    // Fine chart guides stay quiet against the near-black canvas.
    grid: "rgb(255 255 255 / 0.06)",
    gridAlt: "rgb(255 255 255 / 0.09)",

    // Crisp primary text with restrained secondary labels.
    text: "#f4f6fc",
    textDim: "#9fa4b3",

    // Market direction uses the theme's teal and red.
    bull: "#26a69a",
    bear: "#ef5350",
    bullDim: "rgb(38 166 154 / 0.15)",
    bearDim: "rgb(239 83 80 / 0.15)",

    // Blue is reserved for fast series; amber distinguishes slower ones.
    line: "#3987e5",
    area1: "rgb(255 255 255 / 0.18)",
    area2: "transparent",
    ma: "#c98500",
    bb: "#3987e5",
    bbFill: "rgb(57 135 229 / 0.05)",

    // Visible active cursor without adding more saturated colors.
    cross: "rgb(255 255 255 / 0.35)",
    crossPt: "#f4f6fc",

    // Volume remains secondary to price action.
    vol: "rgb(159 164 179 / 0.25)",
    volBull: "rgb(38 166 154 / 0.30)",
    volBear: "rgb(239 83 80 / 0.30)",

    // Fast-series blue is the single UI/chart accent.
    accent: "#3987e5",
  },
};
