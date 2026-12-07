import { readFile } from 'node:fs/promises'
import { defineConfig } from 'vite'

const browserPort = Number(process.env.FRAME_BROWSER_PORT || 41820)
const companionPort = Number(process.env.FRAME_PORT || 41819)
const companionTarget = `http://127.0.0.1:${companionPort}`

const proxy = {
  '/api/frame': {
    target: companionTarget,
    changeOrigin: false,
  },
  '/festival/original': {
    target: companionTarget,
    changeOrigin: false,
  },
  '/birthday/original': {
    target: companionTarget,
    changeOrigin: false,
  },
}

export default defineConfig({
  base: './',
  publicDir: 'public',
  plugins: [{
    name: 'frame-readable-camera-source',
    configureServer(server) {
      server.middlewares.use('/source/cameraSources.txt', async (_req, res, next) => {
        try {
          const source = await readFile(new URL('./src/frame/cameraSources.ts', import.meta.url))
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end(source)
        } catch (error) { next(error) }
      })
    },
  }],
  server: {
    host: '127.0.0.1',
    port: browserPort,
    strictPort: true,
    proxy,
  },
  preview: {
    host: '127.0.0.1',
    port: browserPort,
    strictPort: true,
    proxy,
  },
})
