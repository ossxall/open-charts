<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChartClient, type ChartDocument } from 'open-charts/generator'

const props = defineProps<{
  document: ChartDocument | null
}>()

const previewElement = ref<HTMLElement | null>(null)
let client: ChartClient | undefined

function applyDocument(document: ChartDocument | null): void {
  if (!document || !previewElement.value) return

  if (!client) {
    client = new ChartClient()
    client.mount(previewElement.value, document)
    return
  }

  client.update(document)
}

onMounted(() => applyDocument(props.document))

watch(
  () => props.document,
  (document) => applyDocument(document),
  { flush: 'post' },
)

onBeforeUnmount(() => client?.destroy())
</script>

<template>
  <section class="preview-panel" aria-label="Preview">
    <header class="panel-header">
      <h2>Preview</h2>
    </header>
    <div ref="previewElement" class="preview-surface">
      <p v-if="!document" class="preview-placeholder">
        Run the contract to see its chart output.
      </p>
    </div>
  </section>
</template>

<style scoped>
.preview-panel {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  background: #fff;
}

.panel-header {
  display: flex;
  height: 48px;
  flex: 0 0 48px;
  align-items: center;
  padding: 0 20px;
  border-bottom: 1px solid #e8ebf1;
  background: #fbfcfe;
}

.panel-header h2 {
  margin: 0;
  color: #485267;
  font-size: 13px;
  font-weight: 600;
}

.preview-surface {
  position: relative;
  display: flex;
  overflow: hidden;
  min-height: 0;
  flex: 1;
}

.preview-placeholder {
  align-self: center;
  margin: 0 auto;
  color: #7a8497;
  font-size: 13px;
}

@media (max-width: 760px) {
  .preview-panel {
    min-height: 360px;
  }
}
</style>
