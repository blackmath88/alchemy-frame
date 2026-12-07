import { cp, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { build } from 'vite'

await build({
  configFile: false, publicDir: 'public', base: './',
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    license: { fileName: 'dependency-licenses.md' },
    outDir: 'dist', emptyOutDir: true, target: 'es2022',
    lib: { entry: resolve('src/frame/entry.ts'), name: 'Frame', formats: ['iife'], fileName: () => 'app.js', cssFileName: 'style' },
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
await writeFile('dist/index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FRAME · Infrastructure for experiences</title><link rel="icon" href="data:,"><link rel="stylesheet" href="./style.css"></head><body><div id="root">Opening FRAME…</div><script defer src="./app.js"></script></body></html>`)
await cp('../evidence', 'dist/evidence', { recursive: true })
