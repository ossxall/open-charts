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

export type ChartMarkerPosition = "aboveBar" | "belowBar" | "atPrice";
export type ChartMarkerShape = "arrowUp" | "arrowDown" | "circle" | "diamond";
export type ChartMarkerVariant = "filled" | "outline";

/**
 * A sparse annotation anchored to a chart timestamp.
 *
 * Markers are rendered independently from data series and do not contribute
 * to the chart's automatic price range.
 */
export interface ChartMarker {
  /** Stable identifier unique within the current marker set. */
  id: string;
  /** Timestamp of a point in the chart's primary series. */
  time: number;
  /** Position relative to the candle, or at an explicit price. */
  position: ChartMarkerPosition;
  /** Required when `position` is `atPrice`. */
  price?: number;
  shape: ChartMarkerShape;
  color: string;
  /** Optional compact label rendered beside the marker. */
  label?: string;
  /** Filled markers are prominent; outline markers are subdued. */
  variant?: ChartMarkerVariant;
  /** Pixel offset from the calculated marker position. */
  offset?: number;
  /** Optional application-defined category for grouping or toggling. */
  group?: string;
}
