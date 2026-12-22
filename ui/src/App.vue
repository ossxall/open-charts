<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

const editorUrl = '/api/editor/rsi14'
const code = ref('')
const savedCode = ref('')
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const saveError = ref('')
const editorElement = ref<HTMLTextAreaElement | null>(null)
const gutterElement = ref<HTMLElement | null>(null)

const lineNumbers = computed(() =>
  Array.from({ length: Math.max(1, code.value.split('\n').length) }, (_, index) => index + 1),
)

const statusLabel = computed(() => {
  if (loading.value) return 'Loading source file...'
  if (loadError.value) return 'Unable to load source file'
  if (saving.value) return 'Saving changes...'
  if (saveError.value) return 'Save failed'
  if (code.value !== savedCode.value) return 'Unsaved changes'
  return 'All changes saved'
})

const statusDetail = computed(() => {
  if (loadError.value) return loadError.value
  if (saveError.value) return saveError.value
  if (code.value !== savedCode.value) return 'Save your changes to update editor/rsi14.ts.'
  return 'Changes are written to editor/rsi14.ts.'
})

async function loadSource() {
  loading.value = true
  loadError.value = ''
  saveError.value = ''

  try {
    const response = await fetch(editorUrl)
    if (!response.ok) throw new Error(`Request failed with status ${response.status}.`)

    const source = await response.text()
    code.value = source
    savedCode.value = source
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : 'An unexpected error occurred.'
  } finally {
    loading.value = false
  }
}

async function saveSource() {
  if (saving.value || loading.value || loadError.value || code.value === savedCode.value) return

  saving.value = true
  saveError.value = ''
  const sourceToSave = code.value

  try {
    const response = await fetch(editorUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: sourceToSave,
    })
    if (!response.ok) {
      const details = await response.text()
      throw new Error(details || `Request failed with status ${response.status}.`)
    }

    savedCode.value = sourceToSave
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : 'An unexpected error occurred.'
  } finally {
    saving.value = false
  }
}

function handleEditorKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    void saveSource()
  }
}

function syncGutterScroll() {
  if (gutterElement.value && editorElement.value) {
    gutterElement.value.scrollTop = editorElement.value.scrollTop
  }
}

onMounted(() => {
  void loadSource()
  window.addEventListener('keydown', handleEditorKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleEditorKeydown)
})
</script>

<template>
  <main class="workspace">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Indicator Studio home">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M4 17.5 9 12l3.5 3.5L20 7" />
            <path d="M15.5 7H20v4.5" />
          </svg>
        </span>
        <span>Indicator<span class="brand-light">Studio</span></span>
      </a>
      <div class="topbar-meta">
        <span class="topbar-dot" aria-hidden="true"></span>
        <span>LOCAL WORKSPACE</span>
      </div>
    </header>

    <section class="content">
      <div class="intro">
        <div>
          <p class="eyebrow">DEVELOPMENT WORKSPACE <span> / </span> INDICATORS</p>
          <h1>Source editor</h1>
          <p class="intro-copy">Make changes to your indicator and save them to the project.</p>
        </div>
        <div class="file-pill">
          <span class="file-icon" aria-hidden="true">TS</span>
          <span>TypeScript</span>
        </div>
      </div>

      <section class="editor-card" aria-label="Indicator source editor">
        <div class="editor-toolbar">
          <div class="file-details">
            <span class="file-name">rsi14.ts</span>
            <span class="file-path">editor / rsi14.ts</span>
          </div>
          <div class="toolbar-actions">
            <span class="shortcut"><kbd>⌘</kbd><kbd> S</kbd><span class="shortcut-alt">Ctrl + S</span></span>
            <button
              class="save-button"
              type="button"
              :disabled="loading || saving || !!loadError || code === savedCode"
              @click="saveSource"
            >
              <svg v-if="!saving" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M4 3.75h10.5L17 6.25v10H3v-12.5h1Z" />
                <path d="M6 3.75v5h7v-5M6.5 16.25v-5h7v5" />
              </svg>
              <span v-else class="spinner" aria-hidden="true"></span>
              {{ saving ? 'Saving' : 'Save changes' }}
            </button>
          </div>
        </div>

        <div class="editor-body" :class="{ 'is-loading': loading }">
          <div ref="gutterElement" class="line-gutter" aria-hidden="true">
            <span v-for="line in lineNumbers" :key="line">{{ line }}</span>
          </div>
          <textarea
            ref="editorElement"
            v-model="code"
            class="code-input"
            aria-label="Source code for editor/rsi14.ts"
            aria-describedby="editor-status"
            autocomplete="off"
            autocapitalize="off"
            :disabled="loading || !!loadError"
            placeholder="Loading source..."
            spellcheck="false"
            wrap="off"
            @scroll="syncGutterScroll"
          ></textarea>
          <div v-if="loading" class="loading-overlay" aria-live="polite">
            <span class="spinner" aria-hidden="true"></span>
            Loading source file
          </div>
          <div v-else-if="loadError" class="load-error">
            <span class="error-symbol" aria-hidden="true">!</span>
            <p>Couldn't open <code>editor/rsi14.ts</code>.</p>
            <button type="button" class="retry-button" @click="loadSource">Try again</button>
          </div>
        </div>

        <footer class="editor-footer">
          <div class="save-status" :class="{ 'has-error': !!loadError || !!saveError, 'is-dirty': code !== savedCode && !saveError }">
            <span class="status-indicator" aria-hidden="true"></span>
            <span id="editor-status" role="status" aria-live="polite">{{ statusLabel }}</span>
            <span class="status-detail">{{ statusDetail }}</span>
          </div>
          <div class="editor-meta">
            <span>UTF-8</span>
            <span class="meta-divider"></span>
            <span>TypeScript</span>
            <span class="meta-divider"></span>
            <span>{{ lineNumbers.length }} lines</span>
          </div>
        </footer>
      </section>

      <p class="workspace-note">
        <span class="note-icon" aria-hidden="true">i</span>
        Saving writes directly to the project source file.
      </p>
    </section>
  </main>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600;700&display=swap');

:root {
  font-family: 'DM Sans', sans-serif;
  color: #e7eaf0;
  background: #0c0f14;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  font-optical-sizing: auto;
  font-weight: 400;
  font-size: 14px;

  --muted: #78818d;
  --border: #242a33;
  --green: #9ce5b5;
}

* {
  box-sizing: border-box;
}

body {
  min-width: 360px;
  min-height: 100vh;
  margin: 0;
  background:
    radial-gradient(ellipse at 50% -18%, rgba(74, 113, 90, 0.13), transparent 49%),
    #0c0f14;
}

button,
textarea {
  font: inherit;
}

button:focus-visible,
a:focus-visible,
textarea:focus-visible {
  outline: 2px solid #9ce5b5;
  outline-offset: 3px;
}

.workspace {
  min-height: 100vh;
}

.topbar {
  height: 68px;
  padding: 0 5.2%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.055);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #e7eaf0;
  text-decoration: none;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.035em;
}

.brand-light {
  color: #a6aeb8;
  font-weight: 500;
}

.brand-mark {
  width: 29px;
  height: 29px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(156, 229, 181, 0.22);
  border-radius: 8px;
  background: rgba(156, 229, 181, 0.08);
}

.brand-mark svg {
  width: 17px;
  stroke: var(--green);
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.6;
}

.topbar-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #7e8993;
  font: 500 10px 'DM Mono', monospace;
  letter-spacing: 0.09em;
}

.topbar-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #77d99a;
  box-shadow: 0 0 10px rgba(119, 217, 154, 0.48);
}

.content {
  width: min(100% - 48px, 1060px);
  margin: 0 auto;
  padding: 68px 0 48px;
}

.intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 26px;
}

.eyebrow {
  margin: 0 0 12px;
  color: #88929d;
  font: 500 10px 'DM Mono', monospace;
  letter-spacing: 0.12em;
}

.eyebrow span {
  padding: 0 5px;
  color: #4c565f;
}

h1 {
  margin: 0;
  color: #f0f2f5;
  font-size: clamp(26px, 3vw, 32px);
  font-weight: 600;
  letter-spacing: -0.055em;
}

.intro-copy {
  margin: 8px 0 0;
  color: #929ba6;
  font-size: 13px;
}

.file-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 11px;
  border: 1px solid #283039;
  border-radius: 7px;
  color: #aeb6bf;
  background: rgba(21, 26, 33, 0.72);
  font-size: 11px;
}

.file-icon {
  color: #8eb6ff;
  font: 500 10px 'DM Mono', monospace;
}

.editor-card {
  overflow: hidden;
  border: 1px solid #2a3039;
  border-radius: 10px;
  background: #11151b;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.25), 0 1px rgba(255, 255, 255, 0.025) inset;
}

.editor-toolbar {
  min-height: 61px;
  padding: 0 18px 0 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-bottom: 1px solid #252b34;
  background: #141920;
}

.file-details,
.toolbar-actions {
  display: flex;
  align-items: center;
}

.file-details {
  gap: 12px;
  min-width: 0;
}

.file-name {
  color: #e3e7ed;
  font-size: 12px;
  font-weight: 600;
}

.file-path {
  overflow: hidden;
  color: #727d88;
  font: 11px 'DM Mono', monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toolbar-actions {
  gap: 17px;
  flex-shrink: 0;
}

.shortcut {
  display: inline-flex;
  align-items: center;
  color: #727d88;
  font: 10px 'DM Mono', monospace;
}

kbd {
  font: inherit;
}

.shortcut-alt {
  display: none;
}

.save-button {
  min-height: 34px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: 1px solid #a6e9bb;
  border-radius: 6px;
  color: #101812;
  background: #9ce5b5;
  cursor: pointer;
  font-size: 11px;
  font-weight: 700;
  transition: background 140ms ease, border-color 140ms ease, opacity 140ms ease;
}

.save-button:hover:not(:disabled) {
  border-color: #b7f4c9;
  background: #b0f0c4;
}

.save-button:disabled {
  border-color: #4b6654;
  color: #849b8a;
  background: #263b2d;
  cursor: not-allowed;
}

.save-button svg {
  width: 15px;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.5;
}

.editor-body {
  position: relative;
  min-height: min(70vh, 760px);
  height: 700px;
  display: flex;
  overflow: hidden;
  background: #10141a;
}

.line-gutter {
  width: 54px;
  padding: 19px 13px 22px 0;
  display: flex;
  flex: 0 0 54px;
  flex-direction: column;
  align-items: flex-end;
  overflow: hidden;
  border-right: 1px solid #222831;
  color: #56616c;
  font: 12px/1.65rem 'DM Mono', monospace;
  user-select: none;
}

.code-input {
  width: 100%;
  height: 100%;
  padding: 19px 24px 22px 20px;
  resize: none;
  border: 0;
  border-radius: 0;
  outline: 0;
  color: #c9d4df;
  background: transparent;
  caret-color: #9ce5b5;
  font: 12px/1.65rem 'DM Mono', monospace;
  tab-size: 2;
  white-space: pre;
}

.code-input:focus-visible {
  outline: 0;
}

.code-input:disabled {
  opacity: 0.56;
}

.loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #919ba5;
  background: rgba(16, 20, 26, 0.76);
  font-size: 12px;
}

.load-error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #c5cbd2;
  background: #10141a;
}

.load-error p {
  margin: 12px 0 15px;
  font-size: 13px;
}

.load-error code {
  color: #a8c9ff;
  font: 12px 'DM Mono', monospace;
}

.error-symbol {
  width: 26px;
  height: 26px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(241, 130, 130, 0.3);
  border-radius: 50%;
  color: #f18282;
}

.retry-button {
  padding: 6px 10px;
  border: 1px solid #38424d;
  border-radius: 5px;
  color: #d3dae2;
  background: #1b222a;
  cursor: pointer;
  font-size: 11px;
}

.retry-button:hover {
  background: #242d37;
}

.editor-footer {
  min-height: 43px;
  padding: 0 17px 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-top: 1px solid #252b34;
  background: #141920;
}

.save-status,
.editor-meta {
  min-width: 0;
  display: flex;
  align-items: center;
}

.save-status {
  gap: 8px;
  overflow: hidden;
  color: #8f9a94;
  font-size: 10px;
}

.status-indicator {
  width: 6px;
  height: 6px;
  flex: 0 0 6px;
  border-radius: 50%;
  background: #78d398;
}

.save-status.is-dirty {
  color: #e2bd78;
}

.save-status.is-dirty .status-indicator {
  background: #e2bd78;
}

.save-status.has-error {
  color: #ee9292;
}

.save-status.has-error .status-indicator {
  background: #ee9292;
}

.status-detail {
  overflow: hidden;
  color: #707b86;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editor-meta {
  flex-shrink: 0;
  gap: 9px;
  color: #78838e;
  font: 10px 'DM Mono', monospace;
}

.meta-divider {
  width: 1px;
  height: 11px;
  background: #3a424c;
}

.workspace-note {
  margin: 17px 0 0;
  display: flex;
  align-items: center;
  gap: 8px;
  color: #75808a;
  font-size: 11px;
}

.note-icon {
  width: 14px;
  height: 14px;
  display: inline-grid;
  place-items: center;
  border: 1px solid #4d5964;
  border-radius: 50%;
  color: #96a1ab;
  font: 10px 'DM Mono', monospace;
}

.spinner {
  width: 14px;
  height: 14px;
  display: inline-block;
  border: 2px solid rgba(20, 24, 28, 0.25);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: spin 650ms linear infinite;
}

.loading-overlay .spinner {
  border-color: #38424d;
  border-top-color: #9ce5b5;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (min-width: 1200px) {
  .shortcut-alt {
    display: inline;
    margin-left: 9px;
  }
}

@media (max-width: 680px) {
  .topbar {
    height: 60px;
    padding: 0 20px;
  }

  .content {
    width: calc(100% - 32px);
    padding-top: 42px;
  }

  .intro {
    align-items: flex-start;
  }

  .intro-copy {
    max-width: 280px;
    line-height: 1.6;
  }

  .file-pill {
    margin-top: 27px;
  }

  .editor-toolbar {
    min-height: 57px;
    padding: 0 12px 0 15px;
  }

  .file-details {
    gap: 7px;
  }

  .file-path {
    max-width: 102px;
    font-size: 10px;
  }

  .toolbar-actions {
    gap: 8px;
  }

  .shortcut {
    display: none;
  }

  .save-button {
    padding: 0 9px;
  }

  .editor-body {
    height: min(68vh, 650px);
    min-height: 420px;
  }

  .line-gutter {
    width: 43px;
    flex-basis: 43px;
    padding-right: 10px;
  }

  .code-input {
    padding-right: 14px;
    padding-left: 13px;
    font-size: 11px;
  }

  .editor-footer {
    padding: 9px 12px;
    align-items: flex-start;
  }

  .save-status {
    flex-wrap: wrap;
    row-gap: 4px;
  }

  .status-detail {
    flex-basis: calc(100% - 14px);
    margin-left: 14px;
  }

  .editor-meta {
    gap: 6px;
    font-size: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
