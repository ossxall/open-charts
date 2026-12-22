<template>
  <section class="preview-panel" aria-label="Preview">
    <header class="panel-header">
      <h2>Preview</h2>
    </header>
    <div class="preview-surface"></div>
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
  min-height: 0;
  flex: 1;
}

@media (max-width: 760px) {
  .preview-panel {
    min-height: 360px;
  }
}
</style>
