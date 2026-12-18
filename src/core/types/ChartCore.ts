// OPEN-CHARTS
// Copyright (C) 2026 Juan José Caballero Rey - https://github.com/rey-sudo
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

import { _bindEvents } from "../_bindEvents";
import { _buildLayout } from "../_buildLayout";
import { _grabCanvases } from "../_grabCanvases";
import { _loadCssVariables } from "../_loadCssVariables";
import { _resize } from "../_resize";
import { _requestRender, _startLoop } from "../_startLoop";
import { _visiblePriceRange, type PriceRange } from "../_visiblePriceRange";
import type { ChartEngine } from "../ChartEngine";

/** Internal engine operations and lifecycle methods. */
export class ChartCore {
  constructor(private readonly engine: ChartEngine) {}

  /**
   * Applies configured values as CSS custom properties
   * to this chart instance's root element.
   */
  public loadCssVariables(): void {
    _loadCssVariables(this.engine);
  }

  /**
   * Builds and injects the chart DOM structure into the container.
   *
   * The layout includes:
   * - Main chart pane and rendering canvases
   * - Time axis
   * - Horizontal scrollbar
   * - Legend and indicators containers
   * - Debug/status bar
   */
  public buildLayout(): void {
    _buildLayout(this.engine);
  }

  /**
   * Retrieves all chart DOM elements and initializes their
   * corresponding 2D rendering contexts.
   */
  public grabCanvases(): void {
    _grabCanvases(this.engine);
  }

  /**
   * Recomputes the chart layout after the container size changes.
   *
   * This function synchronizes every rendering surface with the current
   * layout, updates pane geometry, recalculates the drawable chart width,
   * validates the viewport, and schedules a full redraw.
   *
   * The engine observes host-size and device-pixel-ratio changes
   * automatically. Call this method manually when the chart becomes visible
   * again after being laid out at zero size, or when the host layout changes
   * without a resize notification.
   *
   */
  public resize(): void {
    _resize(this.engine);
  }

  /**
   * Registers user interaction handlers and observes host-size and
   * device-pixel-ratio changes required to keep chart canvases synchronized.
   */
  public bindEvents(): void {
    _bindEvents(this.engine);
  }

  /**
   * Starts rendering and schedules the initial frame.
   *
   * Rendering is scheduled with `requestAnimationFrame` only when a layer
   * becomes dirty. Idle charts do not keep requesting frames.
   *
   * Rendering is split into independent passes:
   * - Main chart
   * - Drawings
   * - Overlay
   */
  public startLoop(): void {
    _startLoop(this.engine);
  }

  /** Schedules a frame if rendering is active and no frame is pending. */
  public requestRender(): void {
    _requestRender(this.engine);
  }

  /**
   * Pauses rendering without discarding chart data or dirty state.
   * Call startLoop() after resizing the chart when it becomes visible again.
   */
  public pauseLoop(): void {
    this.engine._running = false;

    if (this.engine._rafId) {
      cancelAnimationFrame(this.engine._rafId);
      this.engine._rafId = 0;
    }
  }

  public visiblePriceRange(): PriceRange {
    return _visiblePriceRange(this.engine);
  }
}
