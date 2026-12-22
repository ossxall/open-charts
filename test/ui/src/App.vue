<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import type { ChartDocument } from "../../ChartGenerator";
import { ChartClient } from "./ChartClient";

const chartContainer = ref<HTMLElement | null>(null);
const errorMessage = ref("");
const chartClient = new ChartClient();

onMounted(async () => {
  try {
    const response = await fetch("/api/chart-contract");
    if (!response.ok) {
      throw new Error(`Backend returned HTTP ${response.status}`);
    }

    const snapshot = (await response.json()) as ChartDocument;
    if (snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.charts)) {
      throw new Error("Backend returned an unsupported chart contract");
    }

    if (chartContainer.value) {
      chartClient.mount(chartContainer.value, snapshot);
    }
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : "Unable to load chart data";
  }
});

onBeforeUnmount(() => {
  chartClient.destroy();
});
</script>

<template>
  <main class="app-shell">
    <header class="app-header">
      <div>
        <p class="eyebrow">Backend visual contract</p>
        <h1>Open Charts · ChartClient</h1>
      </div>
      <p class="hint">Drag to pan · scroll to zoom · move the crosshair</p>
    </header>
    <section
      ref="chartContainer"
      class="chart-stack"
      aria-label="Interactive charts generated from the backend snapshot"
    >
      <p v-if="errorMessage" class="error-message" role="alert">
        {{ errorMessage }}
      </p>
    </section>
  </main>
</template>

<style>
:root {
  color-scheme: dark;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  background: #0c0d0f;
  color: #e7e8ea;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
}

* {
  box-sizing: border-box;
}

html,
body,
#app {
  width: 100%;
  min-width: 320px;
  min-height: 100%;
  margin: 0;
}

body {
  min-height: 100vh;
}

.app-shell {
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  gap: 1rem;
  padding: clamp(1rem, 3vw, 2rem);
}

.app-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.eyebrow {
  margin: 0 0 0.35rem;
  color: #9da3ad;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-size: clamp(1.25rem, 2.5vw, 1.8rem);
  font-weight: 650;
}

.hint {
  margin: 0;
  color: #9da3ad;
  font-size: 0.85rem;
}

.chart-stack {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1rem;
  min-height: 0;
}

.error-message {
  margin: 0;
  padding: 1rem;
  border: 1px solid #6f3439;
  border-radius: 0.5rem;
  color: #ff9a9f;
}

.chart-client__chart {
  width: 100%;
  height: clamp(320px, 48vh, 560px);
  min-height: 280px;
  overflow: hidden;
  border: 1px solid #25282d;
  border-radius: 0.5rem;
  background: #111214;
}

@media (max-width: 640px) {
  .app-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .hint {
    font-size: 0.75rem;
  }

  .chart-client__chart {
    height: 390px;
  }
}
</style>
