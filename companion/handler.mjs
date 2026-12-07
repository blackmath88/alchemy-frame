import { Effect } from 'effect'
import * as HttpServerRequest from 'effect/http/HttpServerRequest'
import * as HttpServerResponse from 'effect/http/HttpServerResponse'
import { readFileSync } from 'node:fs'
import QRCode from 'qrcode-terminal/vendor/QRCode/index.js'

import { benchmarkModule } from './benchmark.mjs'

function qrSvg(url) {
  const matrix = new QRCode(-1, 1)
  matrix.addData(url)
  matrix.make()
  const size = matrix.getModuleCount() + 8
  const modules = matrix.modules
    .flatMap((row, y) =>
      row.map((dark, x) =>
        dark ? 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z' : '',
      ),
    )
    .join('')
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    size +
    ' ' +
    size +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' +
    modules +
    '"/></svg>'
  )
}

export function application(catalog, origin) {
  return Effect.gen(function* () {
    const req = yield* HttpServerRequest.HttpServerRequest
    const url = new URL(req.url, origin)
    const parts = url.pathname.split('/').slice(1)
    const [event, action, id, station] = parts
    const secret = req.headers.authorization?.replace(/^Bearer /, '')
    const headers = {
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'content-security-policy':
        "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'",
    }
    if (
      url.origin !== origin ||
      (req.headers.host && req.headers.host !== new URL(origin).host) ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return HttpServerResponse.empty({ status: 403 })
    const json = value =>
      HttpServerResponse.text(JSON.stringify(value), {
        contentType: 'application/json',
        headers,
      })
    try {
      if (req.method === 'GET' && url.pathname === '/booth.css')
        return HttpServerResponse.text(
          readFileSync(new URL('./booth.css', import.meta.url), 'utf8'),
          { contentType: 'text/css', headers },
        )
      if (req.method === 'GET' && url.pathname === '/image.js')
        return HttpServerResponse.text(benchmarkModule, {
          contentType: 'text/javascript',
          headers,
        })
      if (req.method === 'GET' && url.pathname === '/booth.js')
        return HttpServerResponse.text(
          readFileSync(new URL('./booth.js', import.meta.url), 'utf8'),
          { contentType: 'text/javascript', headers },
        )
      if (!['festival', 'birthday'].includes(event))
        return HttpServerResponse.empty({ status: 404 })
      if (
        req.method === 'GET' &&
        ['station', 'operator', 'display'].includes(action) &&
        !id
      )
        return HttpServerResponse.text(
          readFileSync(new URL('./booth.html', import.meta.url), 'utf8'),
          { contentType: 'text/html', headers },
        )
      if (req.method === 'PUT' && action === 'photo') {
        catalog.authorize(secret, event, 'station')
        const length = Number(req.headers['content-length'])
        if (!Number.isSafeInteger(length) || length <= 0 || length > 8_000_000)
          return HttpServerResponse.empty({ status: 413 })
        const bytes = Buffer.from(yield* req.arrayBuffer)
        return json({ digest: catalog.save(secret, event, id, bytes) })
      }
      if (req.method === 'POST' && action === 'print')
        return json(catalog.print(secret, event, id))
      if (req.method === 'POST' && action === 'claim') {
        const key = catalog.claim(secret, event, id)
        const link = new URL('/' + event + '/original/' + key, origin).href
        return json({
          link,
          qr:
            'data:image/svg+xml;base64,' +
            Buffer.from(qrSvg(link)).toString('base64'),
        })
      }
      if (req.method === 'GET' && action === 'original')
        return HttpServerResponse.uint8Array(catalog.retrieve(event, id), {
          contentType: 'application/octet-stream',
          headers: {
            ...headers,
            'content-disposition': 'attachment; filename="frame-photo.png"',
          },
        })
      if (req.method === 'DELETE' && action === 'claim') {
        catalog.revoke(secret, event, id)
        return json({ revoked: true })
      }
      if (req.method === 'GET' && action === 'stage')
        return HttpServerResponse.uint8Array(
          catalog.stagePhoto(secret, event, station, id),
          { contentType: 'image/png', headers },
        )
      if (req.method === 'GET' && action === 'feed')
        return json(catalog.feed(secret, event))
      if (['PUT', 'DELETE'].includes(req.method) && action === 'stage') {
        catalog.moderate(secret, event, station, id, req.method === 'PUT')
        return json({ approved: req.method === 'PUT' })
      }
      return HttpServerResponse.empty({ status: 404 })
    } catch (error) {
      const status =
        {
          denied: 403,
          missing: 404,
          conflict: 409,
          'wrong-binding': 503,
          'invalid upload': 400,
        }[error.message] ?? 500
      return HttpServerResponse.empty({ status, headers })
    }
  })
}
