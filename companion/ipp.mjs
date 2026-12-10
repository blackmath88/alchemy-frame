// Real RFC 8010 / RFC 8011 IPP/1.1 & IPP/2.0 loopback-only virtual printer
// protocol encoder, decoder, Effect client, and scoped loopback HTTP server.
// Strictly binds 127.0.0.1 and writes digital jobs into an owned directory;
// never contacts system CUPS queues or physical printers.
import { Context, Effect, Layer } from 'effect'
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

import { IppProtocolError } from './errors.mjs'

export const IPP_OP = {
  PRINT_JOB: 0x0002,
  VALIDATE_JOB: 0x0004,
  GET_JOBS: 0x000a,
  GET_PRINTER_ATTRIBUTES: 0x000b,
}

export const IPP_STATUS = {
  SUCCESSFUL_OK: 0x0000,
  CLIENT_ERROR_BAD_REQUEST: 0x0400,
  CLIENT_ERROR_NOT_FOUND: 0x0406,
  CLIENT_ERROR_DOCUMENT_FORMAT_NOT_SUPPORTED: 0x040a,
  SERVER_ERROR_OPERATION_NOT_SUPPORTED: 0x0501,
}

export const IPP_TAG = {
  OPERATION_ATTRIBUTES: 0x01,
  JOB_ATTRIBUTES: 0x02,
  END_OF_ATTRIBUTES: 0x03,
  PRINTER_ATTRIBUTES: 0x04,
  UNSUPPORTED_ATTRIBUTES: 0x05,
  INTEGER: 0x21,
  BOOLEAN: 0x22,
  ENUM: 0x23,
  TEXT_WITHOUT_LANGUAGE: 0x41,
  NAME_WITHOUT_LANGUAGE: 0x42,
  KEYWORD: 0x44,
  URI: 0x45,
  CHARSET: 0x47,
  NATURAL_LANGUAGE: 0x48,
  MIME_MEDIA_TYPE: 0x49,
}

const SUPPORTED_FORMATS = new Set(['image/png', 'application/octet-stream'])

function encodeAttribute(tag, name, value) {
  const nameBuf = Buffer.from(name, 'utf8')
  let valBuf
  if (tag === IPP_TAG.INTEGER || tag === IPP_TAG.ENUM) {
    valBuf = Buffer.alloc(4)
    valBuf.writeInt32BE(Number(value), 0)
  } else if (tag === IPP_TAG.BOOLEAN) {
    valBuf = Buffer.from([value ? 1 : 0])
  } else {
    valBuf = Buffer.from(String(value), 'utf8')
  }
  const header = Buffer.alloc(1 + 2 + nameBuf.length + 2)
  header.writeUInt8(tag, 0)
  header.writeUInt16BE(nameBuf.length, 1)
  nameBuf.copy(header, 3)
  header.writeUInt16BE(valBuf.length, 3 + nameBuf.length)
  return Buffer.concat([header, valBuf])
}

function encodeGroup(groupTag, attributes) {
  const chunks = [Buffer.from([groupTag])]
  for (const attr of attributes) {
    if (Array.isArray(attr.values)) {
      attr.values.forEach((value, idx) => {
        chunks.push(
          encodeAttribute(attr.tag, idx === 0 ? attr.name : '', value),
        )
      })
    } else {
      chunks.push(encodeAttribute(attr.tag, attr.name, attr.value))
    }
  }
  return Buffer.concat(chunks)
}

export function encodeIppMessage({
  major = 2,
  minor = 0,
  code,
  requestId = 1,
  groups = [],
  document = Buffer.alloc(0),
}) {
  const head = Buffer.alloc(8)
  head.writeUInt8(major, 0)
  head.writeUInt8(minor, 1)
  head.writeUInt16BE(code, 2)
  head.writeUInt32BE(requestId, 4)
  const body = groups.map(group => encodeGroup(group.tag, group.attributes))
  return Buffer.concat([
    head,
    ...body,
    Buffer.from([IPP_TAG.END_OF_ATTRIBUTES]),
    document,
  ])
}

export function decodeIppMessage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 9) {
    throw new Error('IPP packet shorter than 9-byte minimum header')
  }
  const major = buffer.readUInt8(0)
  const minor = buffer.readUInt8(1)
  const code = buffer.readUInt16BE(2)
  const requestId = buffer.readUInt32BE(4)
  let offset = 8
  const groups = []
  let currentGroup = null
  let lastAttrName = ''

  while (offset < buffer.length) {
    const tag = buffer.readUInt8(offset++)
    if (tag === IPP_TAG.END_OF_ATTRIBUTES) {
      break
    }
    if (tag >= 0x00 && tag <= 0x0f) {
      currentGroup = { tag, attributes: {} }
      groups.push(currentGroup)
      lastAttrName = ''
      continue
    }
    if (offset + 2 > buffer.length) throw new Error('Truncated IPP name length')
    const nameLen = buffer.readUInt16BE(offset)
    offset += 2
    if (offset + nameLen > buffer.length) throw new Error('Truncated IPP name')
    const name =
      nameLen > 0
        ? buffer.subarray(offset, offset + nameLen).toString('utf8')
        : lastAttrName
    offset += nameLen
    if (nameLen > 0) lastAttrName = name

    if (offset + 2 > buffer.length)
      throw new Error('Truncated IPP value length')
    const valueLen = buffer.readUInt16BE(offset)
    offset += 2
    if (offset + valueLen > buffer.length)
      throw new Error('Truncated IPP value')
    const raw = buffer.subarray(offset, offset + valueLen)
    offset += valueLen

    let value
    if (
      (tag === IPP_TAG.INTEGER || tag === IPP_TAG.ENUM) &&
      valueLen === 4
    ) {
      value = raw.readInt32BE(0)
    } else if (tag === IPP_TAG.BOOLEAN && valueLen === 1) {
      value = raw.readUInt8(0) !== 0
    } else {
      value = raw.toString('utf8')
    }
    if (!currentGroup) {
      currentGroup = { tag: IPP_TAG.OPERATION_ATTRIBUTES, attributes: {} }
      groups.push(currentGroup)
    }
    if (Object.hasOwn(currentGroup.attributes, name)) {
      const existing = currentGroup.attributes[name]
      currentGroup.attributes[name] = Array.isArray(existing)
        ? [...existing, value]
        : [existing, value]
    } else {
      currentGroup.attributes[name] = value
    }
  }

  const document = buffer.subarray(offset)
  return { major, minor, code, requestId, groups, document }
}

function getOperationAttrs(decoded) {
  return (
    decoded.groups.find(g => g.tag === IPP_TAG.OPERATION_ATTRIBUTES)
      ?.attributes ?? {}
  )
}

export function createVirtualIppHandler({ spoolDir, printerUri }) {
  mkdirSync(spoolDir, { recursive: true })
  const jobs = []
  let nextJobId = 1

  function handleBuffer(rawRequest) {
    let req
    try {
      req = decodeIppMessage(rawRequest)
    } catch (err) {
      return encodeIppMessage({
        major: 1,
        minor: 1,
        code: IPP_STATUS.CLIENT_ERROR_BAD_REQUEST,
        requestId: 1,
        groups: [
          {
            tag: IPP_TAG.OPERATION_ATTRIBUTES,
            attributes: [
              { tag: IPP_TAG.CHARSET, name: 'attributes-charset', value: 'utf-8' },
              {
                tag: IPP_TAG.NATURAL_LANGUAGE,
                name: 'attributes-natural-language',
                value: 'en',
              },
              {
                tag: IPP_TAG.TEXT_WITHOUT_LANGUAGE,
                name: 'status-message',
                value: String(err?.message ?? err),
              },
            ],
          },
        ],
      })
    }

    const opAttrs = getOperationAttrs(req)
    const baseOpAttrs = [
      { tag: IPP_TAG.CHARSET, name: 'attributes-charset', value: 'utf-8' },
      {
        tag: IPP_TAG.NATURAL_LANGUAGE,
        name: 'attributes-natural-language',
        value: 'en',
      },
    ]

    if (req.code === IPP_OP.GET_PRINTER_ATTRIBUTES) {
      return encodeIppMessage({
        major: req.major,
        minor: req.minor,
        code: IPP_STATUS.SUCCESSFUL_OK,
        requestId: req.requestId,
        groups: [
          { tag: IPP_TAG.OPERATION_ATTRIBUTES, attributes: baseOpAttrs },
          {
            tag: IPP_TAG.PRINTER_ATTRIBUTES,
            attributes: [
              { tag: IPP_TAG.URI, name: 'printer-uri-supported', value: printerUri },
              {
                tag: IPP_TAG.KEYWORD,
                name: 'uri-security-supported',
                value: 'none',
              },
              {
                tag: IPP_TAG.KEYWORD,
                name: 'uri-authentication-supported',
                value: 'none',
              },
              {
                tag: IPP_TAG.NAME_WITHOUT_LANGUAGE,
                name: 'printer-name',
                value: 'frame-virtual-ipp-loopback',
              },
              { tag: IPP_TAG.ENUM, name: 'printer-state', value: 3 },
              {
                tag: IPP_TAG.KEYWORD,
                name: 'printer-state-reasons',
                value: 'none',
              },
              {
                tag: IPP_TAG.BOOLEAN,
                name: 'printer-is-accepting-jobs',
                value: true,
              },
              {
                tag: IPP_TAG.KEYWORD,
                name: 'ipp-versions-supported',
                values: ['1.1', '2.0'],
              },
              {
                tag: IPP_TAG.ENUM,
                name: 'operations-supported',
                values: [
                  IPP_OP.PRINT_JOB,
                  IPP_OP.VALIDATE_JOB,
                  IPP_OP.GET_JOBS,
                  IPP_OP.GET_PRINTER_ATTRIBUTES,
                ],
              },
              {
                tag: IPP_TAG.CHARSET,
                name: 'charset-configured',
                value: 'utf-8',
              },
              {
                tag: IPP_TAG.CHARSET,
                name: 'charset-supported',
                value: 'utf-8',
              },
              {
                tag: IPP_TAG.NATURAL_LANGUAGE,
                name: 'natural-language-configured',
                value: 'en',
              },
              {
                tag: IPP_TAG.NATURAL_LANGUAGE,
                name: 'generated-natural-language-supported',
                value: 'en',
              },
              {
                tag: IPP_TAG.MIME_MEDIA_TYPE,
                name: 'document-format-default',
                value: 'image/png',
              },
              {
                tag: IPP_TAG.MIME_MEDIA_TYPE,
                name: 'document-format-supported',
                values: ['image/png', 'application/octet-stream'],
              },
              {
                tag: IPP_TAG.KEYWORD,
                name: 'pdl-override-supported',
                value: 'not-attempted',
              },
              {
                tag: IPP_TAG.INTEGER,
                name: 'queued-job-count',
                value: jobs.length,
              },
            ],
          },
        ],
      })
    }

    if (req.code === IPP_OP.VALIDATE_JOB) {
      const format = opAttrs['document-format'] || 'image/png'
      if (!SUPPORTED_FORMATS.has(format)) {
        return encodeIppMessage({
          major: req.major,
          minor: req.minor,
          code: IPP_STATUS.CLIENT_ERROR_DOCUMENT_FORMAT_NOT_SUPPORTED,
          requestId: req.requestId,
          groups: [
            {
              tag: IPP_TAG.OPERATION_ATTRIBUTES,
              attributes: [
                ...baseOpAttrs,
                {
                  tag: IPP_TAG.TEXT_WITHOUT_LANGUAGE,
                  name: 'status-message',
                  value: `Unsupported document-format: ${format}`,
                },
              ],
            },
            {
              tag: IPP_TAG.UNSUPPORTED_ATTRIBUTES,
              attributes: [
                {
                  tag: IPP_TAG.MIME_MEDIA_TYPE,
                  name: 'document-format',
                  value: format,
                },
              ],
            },
          ],
        })
      }
      return encodeIppMessage({
        major: req.major,
        minor: req.minor,
        code: IPP_STATUS.SUCCESSFUL_OK,
        requestId: req.requestId,
        groups: [{ tag: IPP_TAG.OPERATION_ATTRIBUTES, attributes: baseOpAttrs }],
      })
    }

    if (req.code === IPP_OP.PRINT_JOB) {
      const format = opAttrs['document-format'] || 'image/png'
      if (!SUPPORTED_FORMATS.has(format)) {
        return encodeIppMessage({
          major: req.major,
          minor: req.minor,
          code: IPP_STATUS.CLIENT_ERROR_DOCUMENT_FORMAT_NOT_SUPPORTED,
          requestId: req.requestId,
          groups: [
            {
              tag: IPP_TAG.OPERATION_ATTRIBUTES,
              attributes: [
                ...baseOpAttrs,
                {
                  tag: IPP_TAG.TEXT_WITHOUT_LANGUAGE,
                  name: 'status-message',
                  value: `Unsupported document-format: ${format}`,
                },
              ],
            },
          ],
        })
      }
      const jobId = nextJobId++
      const jobName = String(opAttrs['job-name'] || `frame-job-${jobId}`).replace(
        /[^a-zA-Z0-9._-]/g,
        '_',
      )
      const digest = createHash('sha256').update(req.document).digest('hex')
      const filename = `ipp-job-${jobId}-${digest.slice(0, 12)}.png`
      const filePath = join(spoolDir, filename)
      writeFileSync(filePath, req.document, { mode: 0o600 })
      const jobUri = `${printerUri}/jobs/${jobId}`
      const record = {
        jobId,
        jobUri,
        jobName,
        format,
        bytes: req.document.length,
        digest,
        filename,
        filePath,
        state: 'completed',
      }
      jobs.push(record)
      return encodeIppMessage({
        major: req.major,
        minor: req.minor,
        code: IPP_STATUS.SUCCESSFUL_OK,
        requestId: req.requestId,
        groups: [
          { tag: IPP_TAG.OPERATION_ATTRIBUTES, attributes: baseOpAttrs },
          {
            tag: IPP_TAG.JOB_ATTRIBUTES,
            attributes: [
              { tag: IPP_TAG.URI, name: 'job-uri', value: jobUri },
              { tag: IPP_TAG.INTEGER, name: 'job-id', value: jobId },
              { tag: IPP_TAG.ENUM, name: 'job-state', value: 9 },
              {
                tag: IPP_TAG.KEYWORD,
                name: 'job-state-reasons',
                value: 'job-completed-successfully',
              },
            ],
          },
        ],
      })
    }

    if (req.code === IPP_OP.GET_JOBS) {
      return encodeIppMessage({
        major: req.major,
        minor: req.minor,
        code: IPP_STATUS.SUCCESSFUL_OK,
        requestId: req.requestId,
        groups: [
          { tag: IPP_TAG.OPERATION_ATTRIBUTES, attributes: baseOpAttrs },
          ...jobs.map(job => ({
            tag: IPP_TAG.JOB_ATTRIBUTES,
            attributes: [
              { tag: IPP_TAG.URI, name: 'job-uri', value: job.jobUri },
              { tag: IPP_TAG.INTEGER, name: 'job-id', value: job.jobId },
              { tag: IPP_TAG.ENUM, name: 'job-state', value: 9 },
            ],
          })),
        ],
      })
    }

    return encodeIppMessage({
      major: req.major,
      minor: req.minor,
      code: IPP_STATUS.SERVER_ERROR_OPERATION_NOT_SUPPORTED,
      requestId: req.requestId,
      groups: [
        {
          tag: IPP_TAG.OPERATION_ATTRIBUTES,
          attributes: [
            ...baseOpAttrs,
            {
              tag: IPP_TAG.TEXT_WITHOUT_LANGUAGE,
              name: 'status-message',
              value: `Unsupported IPP operation 0x${req.code.toString(16)}`,
            },
          ],
        },
      ],
    })
  }

  return {
    handleBuffer,
    getJobs: () => jobs.map(({ filePath: _hidden, ...pub }) => pub),
    getFullJobs: () => [...jobs],
  }
}

export function startVirtualIppServer(spoolDir) {
  return Effect.acquireRelease(
    Effect.tryPromise({
      try: () =>
        new Promise((resolve, reject) => {
          let handler = null
          const server = createServer((req, res) => {
            if (req.method !== 'POST' || req.url !== '/ipp/print') {
              res.writeHead(404, { 'content-type': 'text/plain' })
              res.end('Not found')
              return
            }
            const chunks = []
            req.on('data', chunk => chunks.push(chunk))
            req.on('end', () => {
              const body = Buffer.concat(chunks)
              const response = handler.handleBuffer(body)
              res.writeHead(200, {
                'content-type': 'application/ipp',
                'content-length': String(response.length),
              })
              res.end(response)
            })
          })
          server.once('error', reject)
          server.listen(0, '127.0.0.1', () => {
            const addr = server.address()
            const port = typeof addr === 'object' && addr ? addr.port : 0
            const httpUrl = `http://127.0.0.1:${port}/ipp/print`
            const ippUri = `ipp://127.0.0.1:${port}/ipp/print`
            handler = createVirtualIppHandler({ spoolDir, printerUri: ippUri })
            resolve({
              server,
              port,
              httpUrl,
              ippUri,
              spoolDir,
              getJobs: handler.getJobs,
              getFullJobs: handler.getFullJobs,
              close: () =>
                new Promise(done => server.close(() => done(undefined))),
            })
          })
        }),
      catch: err =>
        new IppProtocolError({
          operation: 'start-server',
          statusCode: 0x0500,
          detail: String(err?.message ?? err),
        }),
    }),
    handle =>
      Effect.promise(() => handle.close()).pipe(Effect.catch(() => Effect.void)),
  )
}

function sendIppRequest(httpUrl, operationName, payloadBuffer) {
  return Effect.tryPromise({
    try: async () => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 5000)
      try {
        const res = await fetch(httpUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/ipp' },
          body: payloadBuffer,
          signal: controller.signal,
        })
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }
        const raw = Buffer.from(await res.arrayBuffer())
        return decodeIppMessage(raw)
      } finally {
        clearTimeout(timer)
      }
    },
    catch: err =>
      new IppProtocolError({
        operation: operationName,
        statusCode: 0x0500,
        detail: String(err?.message ?? err),
      }),
  }).pipe(
    Effect.flatMap(decoded => {
      if (decoded.code !== IPP_STATUS.SUCCESSFUL_OK) {
        const opAttrs = getOperationAttrs(decoded)
        return Effect.fail(
          new IppProtocolError({
            operation: operationName,
            statusCode: decoded.code,
            detail: String(
              opAttrs['status-message'] ||
                `IPP status 0x${decoded.code.toString(16)}`,
            ),
          }),
        )
      }
      return Effect.succeed(decoded)
    }),
  )
}

export const ippGetPrinterAttributes = Effect.fn('ipp.getPrinterAttributes')(
  function* (httpUrl, printerUri) {
    const requestId = randomBytes(2).readUInt16BE(0) || 1
    const payload = encodeIppMessage({
      major: 2,
      minor: 0,
      code: IPP_OP.GET_PRINTER_ATTRIBUTES,
      requestId,
      groups: [
        {
          tag: IPP_TAG.OPERATION_ATTRIBUTES,
          attributes: [
            { tag: IPP_TAG.CHARSET, name: 'attributes-charset', value: 'utf-8' },
            {
              tag: IPP_TAG.NATURAL_LANGUAGE,
              name: 'attributes-natural-language',
              value: 'en',
            },
            { tag: IPP_TAG.URI, name: 'printer-uri', value: printerUri },
          ],
        },
      ],
    })
    const decoded = yield* sendIppRequest(
      httpUrl,
      'Get-Printer-Attributes',
      payload,
    )
    const printerAttrs =
      decoded.groups.find(g => g.tag === IPP_TAG.PRINTER_ATTRIBUTES)
        ?.attributes ?? {}
    return {
      statusCode: decoded.code,
      ippVersion: `${decoded.major}.${decoded.minor}`,
      printerName: printerAttrs['printer-name'],
      printerState: printerAttrs['printer-state'],
      documentFormats: printerAttrs['document-format-supported'],
      operationsSupported: printerAttrs['operations-supported'],
      acceptingJobs: printerAttrs['printer-is-accepting-jobs'],
    }
  },
)

export const ippValidateJob = Effect.fn('ipp.validateJob')(function* (
  httpUrl,
  printerUri,
  { jobName = 'frame-validate', documentFormat = 'image/png' } = {},
) {
  const requestId = randomBytes(2).readUInt16BE(0) || 2
  const payload = encodeIppMessage({
    major: 2,
    minor: 0,
    code: IPP_OP.VALIDATE_JOB,
    requestId,
    groups: [
      {
        tag: IPP_TAG.OPERATION_ATTRIBUTES,
        attributes: [
          { tag: IPP_TAG.CHARSET, name: 'attributes-charset', value: 'utf-8' },
          {
            tag: IPP_TAG.NATURAL_LANGUAGE,
            name: 'attributes-natural-language',
            value: 'en',
          },
          { tag: IPP_TAG.URI, name: 'printer-uri', value: printerUri },
          { tag: IPP_TAG.NAME_WITHOUT_LANGUAGE, name: 'job-name', value: jobName },
          {
            tag: IPP_TAG.MIME_MEDIA_TYPE,
            name: 'document-format',
            value: documentFormat,
          },
        ],
      },
    ],
  })
  const decoded = yield* sendIppRequest(httpUrl, 'Validate-Job', payload)
  return {
    valid: decoded.code === IPP_STATUS.SUCCESSFUL_OK,
    statusCode: decoded.code,
    documentFormat,
  }
})

export const ippPrintJob = Effect.fn('ipp.printJob')(function* (
  httpUrl,
  printerUri,
  { jobName, documentFormat = 'image/png', document },
) {
  const requestId = randomBytes(2).readUInt16BE(0) || 3
  const payload = encodeIppMessage({
    major: 2,
    minor: 0,
    code: IPP_OP.PRINT_JOB,
    requestId,
    groups: [
      {
        tag: IPP_TAG.OPERATION_ATTRIBUTES,
        attributes: [
          { tag: IPP_TAG.CHARSET, name: 'attributes-charset', value: 'utf-8' },
          {
            tag: IPP_TAG.NATURAL_LANGUAGE,
            name: 'attributes-natural-language',
            value: 'en',
          },
          { tag: IPP_TAG.URI, name: 'printer-uri', value: printerUri },
          {
            tag: IPP_TAG.NAME_WITHOUT_LANGUAGE,
            name: 'requesting-user-name',
            value: 'frame-station',
          },
          { tag: IPP_TAG.NAME_WITHOUT_LANGUAGE, name: 'job-name', value: jobName },
          {
            tag: IPP_TAG.MIME_MEDIA_TYPE,
            name: 'document-format',
            value: documentFormat,
          },
        ],
      },
    ],
    document: Buffer.from(document),
  })
  const decoded = yield* sendIppRequest(httpUrl, 'Print-Job', payload)
  const jobAttrs =
    decoded.groups.find(g => g.tag === IPP_TAG.JOB_ATTRIBUTES)?.attributes ?? {}
  return {
    jobId: jobAttrs['job-id'],
    jobUri: jobAttrs['job-uri'],
    jobState: jobAttrs['job-state'],
    status: 'accepted',
    implementation: 'virtual-ipp',
    digest: createHash('sha256').update(document).digest('hex'),
  }
})

export class VirtualIppService extends Context.Service()('frame/VirtualIpp') {}

export const VirtualIppLayer = spoolDir =>
  Layer.effect(
    VirtualIppService,
    Effect.gen(function* () {
      const server = yield* startVirtualIppServer(spoolDir)
      return {
        httpUrl: server.httpUrl,
        ippUri: server.ippUri,
        port: server.port,
        getAttributes: () =>
          ippGetPrinterAttributes(server.httpUrl, server.ippUri),
        validateJob: opts =>
          ippValidateJob(server.httpUrl, server.ippUri, opts),
        printJob: opts => ippPrintJob(server.httpUrl, server.ippUri, opts),
        getJobs: () => Effect.sync(() => server.getJobs()),
      }
    }),
  )
