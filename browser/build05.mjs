import { build } from 'vite'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const outDir = '../studies/frame-05'
const hash = path => JSON.stringify(createHash('sha256').update(readFileSync(path)).digest('hex'))
await build({
  configFile: false, publicDir: false,
  define: {
    WORKFLOW_SHA256: hash('src/study05/workflow.ts'),
    FIXTURE_SHA256: hash(outDir + '/party.webp'),
  },
  build: {
    outDir, emptyOutDir: false, target: 'es2022',
    lib: { entry: 'src/study05/engine.ts', formats: ['es'], fileName: () => 'engine.js' },
    rolldownOptions: { output: { banner: '/*! Effect 4.2.0\n' + readFileSync('node_modules/effect/LICENSE', 'utf8') + '*/' } },
  },
})
