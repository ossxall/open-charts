import type { ChartEngine } from "../../core/ChartEngine";
import type { ChartOptions } from "../../core/config";
import type {
  AnyChartSeries,
  AnySeriesDefinition,
  ChartMarker,
  ChartMarkerPosition,
  ChartMarkerShape,
  ChartMarkerVariant,
} from "../../core/types";
import { _assertSeriesTimeAlignment } from "../../core/_assertSeriesTimeAlignment";
import { _applyOptions } from "../_applyOptions";
import { _destroy } from "../_destroy";
import { addSeries } from "../addSeries";

/**
 * Public API exposed by the chart engine.
 */
export class ChartApi {
  constructor(private readonly engine: ChartEngine) {}

  /**
   * Creates and registers a new chart series.
   *
   * The series is instantiated from the provided series definition and added
   * to the chart. Each registered series maintains its own data, computed
   * values, and parameter state independently of the original definition.
   * All series in one chart share its time viewport and price scale, so their
   * data must use the same timeline and price coordinate system. The series
   * `layer` selects drawing order, not a separate pane.
   *
   * @param def The series definition describing how the series computes and renders.
   * @returns The created series instance.
   */
  public addSeries(def: AnySeriesDefinition): AnyChartSeries {
    return addSeries(this.engine, def);
  }

  /**
   * Replaces the chart's sparse marker annotations.
   *
   * Marker timestamps must match points in the primary series. Markers are
   * drawn in the annotation layer and do not affect automatic price scaling.
   */
  public setMarkers(markers: readonly ChartMarker[]): void {
    if (!Array.isArray(markers)) {
      throw new TypeError("Chart markers must be provided as an array");
    }

    const ids = new Set<string>();
    const nextMarkers = markers.map((marker) => {
      if (
        !marker ||
        typeof marker.id !== "string" ||
        marker.id.trim().length === 0 ||
        ids.has(marker.id) ||
        typeof marker.time !== "number" ||
        !Number.isFinite(marker.time) ||
        !isMarkerPosition(marker.position) ||
        !isMarkerShape(marker.shape) ||
        typeof marker.color !== "string" ||
        marker.color.trim().length === 0 ||
        (marker.label !== undefined && typeof marker.label !== "string") ||
        (marker.group !== undefined && typeof marker.group !== "string") ||
        (marker.variant !== undefined && !isMarkerVariant(marker.variant)) ||
        (marker.price !== undefined &&
          (typeof marker.price !== "number" ||
            !Number.isFinite(marker.price))) ||
        (marker.offset !== undefined &&
          (typeof marker.offset !== "number" ||
            !Number.isFinite(marker.offset))) ||
        (marker.position === "atPrice" &&
          (typeof marker.price !== "number" ||
            !Number.isFinite(marker.price)))
      ) {
        throw new TypeError(`Invalid chart marker${marker?.id ? ` '${marker.id}'` : ""}`);
      }

      ids.add(marker.id);
      return { ...marker };
    });

    nextMarkers.sort(
      (left, right) =>
        left.time - right.time || left.id.localeCompare(right.id),
    );
    this.engine._markers = nextMarkers;
    this.engine.drawingsDirty = true;
  }

  /** Removes every chart marker. */
  public clearMarkers(): void {
    this.setMarkers([]);
  }

  /**
   * Returns a registered series by ID.
   *
   * @param id Series identifier.
   * @returns The series, or `null` when it is not registered.
   */
  public getSeries(id: string): AnyChartSeries | null {
    return this.engine._series.get(id) ?? null;
  }

  /**
   * Returns a snapshot of the currently registered series.
   * Mutating the returned array does not change the chart registry.
   */
  public getSeriesList(): readonly AnyChartSeries[] {
    return [...this.engine._series.values()];
  }

  /**
   * Sets a series' visibility through its lifecycle method.
   *
   * @returns Whether a matching series was found.
   */
  public setSeriesVisible(id: string, visible: boolean): boolean {
    const series = this.getSeries(id);
    if (!series) return false;

    series.setVisible(visible);
    return true;
  }

  /**
   * Toggles a series' visibility.
   *
   * @returns Whether a matching series was found.
   */
  public toggleSeries(id: string): boolean {
    const series = this.getSeries(id);
    if (!series) return false;

    series.setVisible(!series.enabled);
    return true;
  }

  /** Returns whether the registered series is visible. */
  public isSeriesVisible(id: string): boolean {
    return this.getSeries(id)?.enabled ?? false;
  }

  /**
   * Removes a series through its lifecycle method so pending work, chart
   * state, and subscribers are updated consistently.
   *
   * @param id Series identifier.
   * @returns Whether a matching series was removed.
   */
  public removeSeries(id: string): boolean {
    const series = this.engine._series.get(id);
    if (!series) return false;

    series.destroy();
    return true;
  }

  /**
   * Applies one or more chart options.
   *
   * Only the properties provided in `newOptions` are updated; all other
   * existing options remain unchanged.
   *
   * @param newOptions Partial chart configuration to apply.
   */
  public applyOptions(newOptions: Partial<ChartOptions>) {
    _applyOptions(this.engine, newOptions);
  }

  /**
   * Checks that populated series share the primary series' strictly
   * increasing timestamp sequence.
   *
   * Call after updating a group of series. Throws a `RangeError` with the
   * offending series and index when their timelines do not match.
   */
  public assertSeriesTimeAlignment(): void {
    _assertSeriesTimeAlignment(this.engine);
  }

  public destroy() {
    _destroy(this.engine);
  }
}

function isMarkerPosition(value: unknown): value is ChartMarkerPosition {
  return value === "aboveBar" || value === "belowBar" || value === "atPrice";
}

function isMarkerShape(value: unknown): value is ChartMarkerShape {
  return (
    value === "arrowUp" ||
    value === "arrowDown" ||
    value === "circle" ||
    value === "diamond"
  );
}

function isMarkerVariant(value: unknown): value is ChartMarkerVariant {
  return value === "filled" || value === "outline";
}
