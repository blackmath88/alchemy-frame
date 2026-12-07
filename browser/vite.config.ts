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
