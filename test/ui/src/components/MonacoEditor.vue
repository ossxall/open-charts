<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as monaco from 'monaco-editor/editor/editor.api.js'
import 'monaco-editor/languages/definitions/javascript/register.js'
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker'
import '../../node_modules/monaco-editor/min/vs/editor/editor.main.css'

const editorElement = ref<HTMLElement | null>(null)
let editor: monaco.editor.IStandaloneCodeEditor | undefined

self.MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
}

onMounted(() => {
  if (!editorElement.value) return

  editor = monaco.editor.create(editorElement.value, {
    value: [
      'function greet(name) {',
      "  return `Hello, ${name}!`",
      '}',
      '',
      "console.log(greet('world'))",
    ].join('\n'),
    language: 'javascript',
    theme: 'vs-dark',
    automaticLayout: true,
    minimap: { enabled: false },
    fontSize: 14,
    lineHeight: 22,
    padding: { top: 18 },
    scrollBeyondLastLine: false,
    roundedSelection: false,
  })
})

onBeforeUnmount(() => {
  editor?.dispose()
})
</script>

<template>
  <section class="editor-panel" aria-label="Code editor">
    <header class="panel-header">
      <span class="file-indicator" aria-hidden="true"></span>
      <h1>Editor</h1>
      <span class="file-name">script.js</span>
    </header>
    <div ref="editorElement" class="editor-surface"></div>
  </section>
</template>

<style scoped>
.editor-panel {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  border-right: 1px solid #dce1ea;
  background: #1e1e1e;
}

.panel-header {
  display: flex;
  height: 48px;
  flex: 0 0 48px;
  align-items: center;
  gap: 10px;
  padding: 0 18px;
  border-bottom: 1px solid #343434;
  background: #252526;
  color: #e6e6e6;
}

.panel-header h1 {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

.file-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #e7bd53;
}

.file-name {
  margin-left: auto;
  color: #a7a7a7;
  font-size: 12px;
}

.editor-surface {
  width: 100%;
  min-height: 0;
  flex: 1;
}

@media (max-width: 760px) {
  .editor-panel {
    min-height: 440px;
    border-right: 0;
    border-bottom: 1px solid #dce1ea;
  }
}
</style>
