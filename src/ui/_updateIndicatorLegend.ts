import type { ChartEngine } from "../core/ChartEngine";
import { _openSeriesSettings } from "./_openSeriesSettings";

const GEAR_ICON = `
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="3"></circle>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
  </svg>
`;

const TRASH_ICON = `
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M3 6h18"></path>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path>
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
    <line x1="10" y1="11" x2="10" y2="17"></line>
    <line x1="14" y1="11" x2="14" y2="17"></line>
  </svg>
`;

const ARROW_UP_ICON = `
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="m18 15-6-6-6 6"></path>
  </svg>
`;

const ARROW_DOWN_ICON = `
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="m6 9 6 6 6-6"></path>
  </svg>
`;

/** 
 * 
 * Tracks containers that already have the delegated click handler.
 * Indicator items are reused between updates, so the click listener is
 * bound once per container and reused through event delegation.
 * 
 * */
const _delegationBound = new WeakSet<HTMLElement>();

/**
 * 
 * Binds the series controls to the indicators container.
 *
 * 1. Skip the container if delegation is already attached.
 * 2. Listen for clicks and resolve the relevant control.
 * 3. Read the series id from the control's data attribute.
 * 4. Resolve the series and open settings, delete it, or move its legend item.
 * 5. The listener is tied to the engine abort signal and is removed when the engine is disposed.
 * 
 */
function _bindSettingsDelegation(
  engine: ChartEngine,
  container: HTMLElement,
): void {
  if (_delegationBound.has(container)) return;

  _delegationBound.add(container);

  container.addEventListener(
    "click",
    (event: MouseEvent) => {
      const settingsTarget = (event.target as HTMLElement).closest<HTMLElement>(
        ".chart-indicators-item-settings",
      );

      if (settingsTarget && settingsTarget.dataset.seriesId) {
        event.stopPropagation();

        const series = engine.api.getSeries(settingsTarget.dataset.seriesId);

        if (series) {
          _openSeriesSettings(engine, series);
        }

        return;
      }

      const moveUpTarget = (event.target as HTMLElement).closest<HTMLElement>(
        ".chart-indicators-item-move-up",
      );
      const moveDownTarget = (event.target as HTMLElement).closest<HTMLElement>(
        ".chart-indicators-item-move-down",
      );

      if (moveUpTarget || moveDownTarget) {
        event.stopPropagation();

        const button = moveUpTarget ?? moveDownTarget;
        const item = button?.closest<HTMLElement>(".chart-indicators-item");
        const sibling = moveUpTarget
          ? item?.previousElementSibling
          : item?.nextElementSibling;

        if (item && sibling?.classList.contains("chart-indicators-item")) {
          if (moveUpTarget) {
            container.insertBefore(item, sibling);
          } else {
            container.insertBefore(sibling, item);
          }

          _updateMoveButtons(container);
        }

        return;
      }

      const deleteTarget = (event.target as HTMLElement).closest<HTMLElement>(
        ".chart-indicators-item-delete",
      );

      if (deleteTarget && deleteTarget.dataset.seriesId) {
        event.stopPropagation();

        if (engine.api.removeSeries(deleteTarget.dataset.seriesId)) {
          _updateIndicatorLegend(engine, -1);
        }
      }
    },
    { signal: engine._abortController.signal },
  );
}

/**
 * Updates the disabled state of the move controls to reflect the current
 * visual order of the indicator items.
 */
function _updateMoveButtons(container: HTMLElement): void {
  const items = Array.from(
    container.querySelectorAll<HTMLElement>(
      ":scope > .chart-indicators-item",
    ),
  );

  items.forEach((item, index) => {
    const moveUp = item.querySelector<HTMLButtonElement>(
      ".chart-indicators-item-move-up",
    );
    const moveDown = item.querySelector<HTMLButtonElement>(
      ".chart-indicators-item-move-down",
    );

    if (moveUp) moveUp.disabled = index === 0;
    if (moveDown) moveDown.disabled = index === items.length - 1;
  });
}

/**
 * 
 * Updates the indicator legend for the current bar.
 * 1. Resolve the indicators container and ensure settings delegation is bound.
 * 2. Iterate over all registered series.
 * 3. Build the legend values for the current bar using the series definition.
 * 4. Create the legend item if it does not exist.
 * 5. Refresh its values and visibility state without replacing the controls.
 * 6. Existing legend items are reused when possible. The settings button stores
 * the series id so the delegated click handler can resolve the corresponding
 * series and open its settings modal.
 * 
 */
export function _updateIndicatorLegend(
  engine: ChartEngine,
  barIndex: number,
): void {
  const container = engine.indicatorsDiv;

  if (!container) return;

  _bindSettingsDelegation(engine, container);

  const seriesList = engine.api.getSeriesList();
  const seriesIds = new Set(seriesList.map((series) => series.def.id));
  let structureChanged = false;

  container
    .querySelectorAll<HTMLElement>(
      ":scope > .chart-indicators-item",
    )
    .forEach((item) => {
      const seriesId = item.dataset.seriesId;

      if (seriesId && !seriesIds.has(seriesId)) {
        item.remove();
        structureChanged = true;
      }
    });

  seriesList.forEach((series) => {
    const { def, enabled, data, values } = series;

    const id = `chart-indicators-item-${def.id}`;
    let item = container.querySelector<HTMLElement>(`#${id}`);

    const opacity = enabled ? "1" : "0.4";
    const title = enabled ? "Click to hide" : "Click to show";

    const legend = def.legend?.(data, values, barIndex, series.params) ?? [];

    const legendHtml = legend
      .map(
        (v) => `
      <span class="chart-indicators-item-label">
        ${v.label}:
      </span>
      <span
        class="chart-indicators-item-value"
        ${v.color ? `style="color:${v.color}"` : ""}
      >
        ${v.value}
      </span>
    `,
      )
      .join(" ");

    if (!item) {
      item = document.createElement("div");
      item.id = id;
      item.className = "chart-indicators-item";
      item.style.cursor = "pointer";
      item.dataset.seriesId = def.id;
      item.innerHTML = `
        <span class="chart-indicators-item-name">
          ${def.label}
        </span>

        <span class="chart-indicators-item-legend">
          ${legendHtml}
        </span>

        <button
          type="button"
          class="chart-indicators-item-move-up"
          title="Move ${def.label} up"
          aria-label="Move ${def.label} up"
          data-series-id="${def.id}"
        >
          ${ARROW_UP_ICON}
        </button>

        <button
          type="button"
          class="chart-indicators-item-move-down"
          title="Move ${def.label} down"
          aria-label="Move ${def.label} down"
          data-series-id="${def.id}"
        >
          ${ARROW_DOWN_ICON}
        </button>

        <button
          type="button"
          class="chart-indicators-item-settings"
          title="Configure series"
          data-series-id="${def.id}"
        >
          ${GEAR_ICON}
        </button>

        <button
          type="button"
          class="chart-indicators-item-delete"
          title="Delete series"
          data-series-id="${def.id}"
        >
          ${TRASH_ICON}
        </button>
      `;

      item.addEventListener("click", (event) => {
        if ((event.target as HTMLElement).closest("button")) return;
        engine.api.toggleSeries(def.id);
      });

      container.appendChild(item);
      structureChanged = true;
    }

    const legendContainer = item.querySelector<HTMLElement>(
      ".chart-indicators-item-legend",
    );
    const currentLabels =
      legendContainer?.querySelectorAll<HTMLElement>(
        ".chart-indicators-item-label",
      ) ?? [];
    const currentValues =
      legendContainer?.querySelectorAll<HTMLElement>(
        ".chart-indicators-item-value",
      ) ?? [];

    if (legendContainer) {
      if (
        currentLabels.length !== legend.length
        || currentValues.length !== legend.length
      ) {
        legendContainer.innerHTML = legendHtml;
      } else {
        legend.forEach((value, index) => {
          const label = currentLabels[index];
          const currentValue = currentValues[index];

          if (label) label.textContent = `${value.label}:`;

          if (currentValue) {
            currentValue.textContent = `${value.value}`;

            if (value.color) {
              currentValue.style.color = value.color;
            } else {
              currentValue.style.removeProperty("color");
            }
          }
        });
      }
    }

    item.style.opacity = opacity;
    item.title = title;

    const moveUp = item.querySelector<HTMLButtonElement>(
      ".chart-indicators-item-move-up",
    );
    const moveDown = item.querySelector<HTMLButtonElement>(
      ".chart-indicators-item-move-down",
    );

    if (moveUp) moveUp.disabled = !item.previousElementSibling;
    if (moveDown) moveDown.disabled = !item.nextElementSibling;
  });

  if (structureChanged) {
    _updateMoveButtons(container);
  }
}
