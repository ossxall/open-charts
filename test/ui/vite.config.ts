import { fileURLToPath, URL } from 'node:url'

import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

function chartContractApi(): Plugin {
  return {
    name: 'chart-contract-api',
    configureServer(server) {
      const contractModule = fileURLToPath(new URL('../index.ts', import.meta.url))

      server.middlewares.use('/api/chart-contract', async (request, response, next) => {
        if (request.method !== 'GET') {
          next()
          return
        }

        try {
          const { JSONInstructions } = await server.ssrLoadModule(contractModule)
          console.log(JSONInstructions);
          response.statusCode = 200
          response.setHeader('content-type', 'application/json; charset=utf-8')
          response.end(JSON.stringify(JSONInstructions))
        } catch (error) {
          response.statusCode = 500
          response.setHeader('content-type', 'application/json; charset=utf-8')
          response.end(
            JSON.stringify({
              error: error instanceof Error ? error.message : 'Contract generation failed',
            }),
          )
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    chartContractApi(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
