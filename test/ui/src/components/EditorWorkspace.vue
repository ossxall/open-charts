<script setup lang="ts">
import MonacoEditor from './MonacoEditor.vue'
import PreviewPane from './PreviewPane.vue'
</script>

<template>
  <section class="workspace" aria-label="Code workspace">
    <MonacoEditor />
    <PreviewPane />
  </section>
</template>

<style scoped>
.workspace {
  display: grid;
  width: min(1440px, 100%);
  height: min(780px, calc(100vh - 80px));
  min-height: 480px;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid #dce1ea;
  border-radius: 14px;
  background: #fff;
  box-shadow:
    0 24px 60px rgb(27 39 61 / 8%),
    0 2px 8px rgb(27 39 61 / 4%);
}

@media (max-width: 760px) {
  .workspace {
    height: auto;
    min-height: 0;
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
