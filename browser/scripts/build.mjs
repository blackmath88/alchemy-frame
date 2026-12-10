import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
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
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
await writeFile('dist/index.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FRAME · Photo Booth</title><link rel="icon" href="data:,"><link rel="stylesheet" href="./style.css"></head><body><div id="root">Opening FRAME…</div><script defer src="./app.js"></script></body></html>`)
await mkdir('dist/source', { recursive: true })
await copyFile('src/frame/cameraSources.ts', 'dist/source/cameraSources.txt')
await copyFile('../THIRD-PARTY-NOTICES.md', 'dist/THIRD-PARTY-NOTICES.md')
for (const file of [
  'v1/schema.json',
  'v1/frame.fixture.json',
  'v1/native-comparison.json',
  'v1/native-comparison.recheck.json',
  'recorded/restart.json',
  'v2/frame-v2-comparison.json',
  'v2/lifecycle-receipt.json',
  'v2/browser-original.json',
  'v2/birthday-to-festival.json',
]) {
  const destination = 'dist/evidence/' + file
  await mkdir(dirname(destination), { recursive: true })
  await copyFile('../evidence/' + file, destination)
}

for (const file of ['docs/CAMERA-SOURCES.md', 'provenance/scenic-sources.json']) {
  await mkdir(dirname('dist/' + file), { recursive: true })
  await copyFile('../' + file, 'dist/' + file)
}
