import { fileURLToPath, URL } from 'node:url'
import { readFile, writeFile } from 'node:fs/promises'

import { defineConfig, type Connect, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

const editorApiPath = '/api/editor/rsi14'
const editorFilePath = fileURLToPath(new URL('../editor/rsi14.ts', import.meta.url))
const maxEditorFileSize = 1_000_000

class PayloadTooLargeError extends Error {}

async function readRequestBody(request: Connect.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0

  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.byteLength
    if (size > maxEditorFileSize) throw new PayloadTooLargeError()
    chunks.push(buffer)
  }

  return Buffer.concat(chunks).toString('utf8')
}

function respond(response: Parameters<Connect.NextHandleFunction>[1], status: number, body: string) {
  response.statusCode = status
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Type', 'text/plain; charset=utf-8')
  response.end(body)
}

function createEditorApiMiddleware(): Connect.NextHandleFunction {
  return (request, response, next) => {
    if (request.url?.split('?')[0] !== editorApiPath) {
      next()
      return
    }

    const origin = request.headers.origin
    if (origin) {
      try {
        if (new URL(origin).host !== request.headers.host) {
          respond(response, 403, 'Cross-origin requests are not allowed.')
          return
        }
      } catch {
        respond(response, 403, 'Invalid request origin.')
        return
      }
    }

    void (async () => {
      if (request.method === 'GET') {
        const source = await readFile(editorFilePath, 'utf8')
        respond(response, 200, source)
        return
      }

      if (request.method === 'PUT') {
        const source = await readRequestBody(request)
        await writeFile(editorFilePath, source, 'utf8')
        respond(response, 200, 'Saved.')
        return
      }

      response.setHeader('Allow', 'GET, PUT')
      respond(response, 405, 'Method not allowed.')
    })().catch((error: unknown) => {
      if (response.headersSent) {
        next(error instanceof Error ? error : new Error('Editor request failed.'))
        return
      }

      if (error instanceof PayloadTooLargeError) {
        respond(response, 413, 'The source file is too large to save.')
        return
      }

      respond(response, 500, 'Unable to access the RSI editor source file.')
    })
  }
}

const editorApiPlugin: Plugin = {
  name: 'rsi14-editor-api',
  configureServer(server) {
    server.middlewares.use(createEditorApiMiddleware())
  },
  configurePreviewServer(server) {
    server.middlewares.use(createEditorApiMiddleware())
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    editorApiPlugin,
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
