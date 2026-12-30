// Builds the explainer and serves it on the loopback interface only.
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url)), dist = join(here, 'dist')
const port = Number(process.env.PORT ?? 4180)
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.txt': 'text/plain' }

execFileSync(process.execPath, [join(here, 'build.mjs')], { stdio: 'inherit' })
// The same headers the published copy gets.
const headers = Object.fromEntries((await readFile(join(dist, '_headers'), 'utf8')).split('\n').slice(1).filter(Boolean).map(line => [line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]))
createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
  const file = join(dist, path.endsWith(sep) ? path + 'index.html' : path)
  try {
    if (!file.startsWith(dist + sep)) throw Error('outside dist')
    const body = await readFile(file)
    response.writeHead(200, { ...headers, 'content-type': (types[extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(body)
  } catch { response.writeHead(404).end('Not found') }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`))
