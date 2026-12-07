import { Effect, Exit } from 'effect'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'

import {
  IPP_OP,
  IPP_STATUS,
  IPP_TAG,
  VirtualIppLayer,
  VirtualIppService,
  decodeIppMessage,
  encodeIppMessage,
  startVirtualIppServer,
} from './ipp.mjs'

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yX2QAAAAASUVORK5CYII=',
  'base64',
)

test('RFC 8010 binary IPP codec round-trips operation attributes and document bytes', () => {
  const encoded = encodeIppMessage({
    major: 2,
    minor: 0,
    code: IPP_OP.PRINT_JOB,
    requestId: 42,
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
            tag: IPP_TAG.MIME_MEDIA_TYPE,
            name: 'document-format',
            value: 'image/png',
          },
        ],
      },
    ],
    document: PNG_1X1,
  })
  const decoded = decodeIppMessage(encoded)
  assert.equal(decoded.major, 2)
  assert.equal(decoded.minor, 0)
  assert.equal(decoded.code, IPP_OP.PRINT_JOB)
  assert.equal(decoded.requestId, 42)
  assert.equal(decoded.groups[0].attributes['document-format'], 'image/png')
  assert.deepEqual(decoded.document, PNG_1X1)
})

test('Virtual IPP loopback server executes Get-Printer-Attributes, Validate-Job, Print-Job and rejects unsupported formats', async () => {
  const spoolDir = mkdtempSync(join(tmpdir(), 'frame-ipp-spool-'))
  const program = Effect.gen(function* () {
    const ipp = yield* VirtualIppService
    const attrs = yield* ipp.getAttributes()
    assert.equal(attrs.statusCode, IPP_STATUS.SUCCESSFUL_OK)
    assert.equal(attrs.printerState, 3)
    assert.equal(attrs.acceptingJobs, true)
    assert.ok(attrs.documentFormats.includes('image/png'))

    const validated = yield* ipp.validateJob({
      jobName: 'frame-test-png',
      documentFormat: 'image/png',
    })
    assert.equal(validated.valid, true)

    const invalidExit = yield* Effect.exit(
      ipp.validateJob({
        jobName: 'frame-bad-pdf',
        documentFormat: 'application/pdf',
      }),
    )
    assert.ok(Exit.isFailure(invalidExit))

    const printed = yield* ipp.printJob({
      jobName: 'frame-photo-1',
      documentFormat: 'image/png',
      document: PNG_1X1,
    })
    assert.equal(printed.jobId, 1)
    assert.equal(printed.jobState, 9)
    assert.equal(printed.implementation, 'virtual-ipp')

    const jobs = yield* ipp.getJobs()
    assert.equal(jobs.length, 1)
    const spooledBytes = readFileSync(join(spoolDir, jobs[0].filename))
    assert.deepEqual(spooledBytes, PNG_1X1)
    return { attrs, printed, jobs }
  }).pipe(Effect.provide(VirtualIppLayer(spoolDir)), Effect.scoped)

  const result = await Effect.runPromise(program)
  assert.equal(result.jobs[0].bytes, PNG_1X1.length)
})

test('macOS ipptool (when available) interoperates cleanly with loopback virtual IPP server', async () => {
  const ipptoolPath = '/usr/bin/ipptool'
  if (!existsSync(ipptoolPath)) {
    return
  }
  const workDir = mkdtempSync(join(tmpdir(), 'frame-ipptool-'))
  const spoolDir = join(workDir, 'spool')
  const pngFile = join(workDir, 'sample.png')
  const testFile = join(workDir, 'loopback-verify.test')
  writeFileSync(pngFile, PNG_1X1)
  writeFileSync(
    testFile,
    [
      '{',
      '  NAME "Get-Printer-Attributes on FRAME loopback virtual IPP"',
      '  OPERATION Get-Printer-Attributes',
      '  GROUP operation-attributes-tag',
      '  ATTR charset attributes-charset utf-8',
      '  ATTR naturalLanguage attributes-natural-language en',
      '  ATTR uri printer-uri $uri',
      '  STATUS successful-ok',
      '  EXPECT printer-name OF-TYPE nameWithoutLanguage WITH-VALUE "frame-virtual-ipp-loopback"',
      '  EXPECT printer-state OF-TYPE enum WITH-VALUE 3',
      '}',
      '{',
      '  NAME "Validate-Job image/png on FRAME loopback virtual IPP"',
      '  OPERATION Validate-Job',
      '  GROUP operation-attributes-tag',
      '  ATTR charset attributes-charset utf-8',
      '  ATTR naturalLanguage attributes-natural-language en',
      '  ATTR uri printer-uri $uri',
      '  ATTR mimeMediaType document-format image/png',
      '  STATUS successful-ok',
      '}',
      '{',
      '  NAME "Print-Job PNG byte-for-byte on FRAME loopback virtual IPP"',
      '  OPERATION Print-Job',
      '  GROUP operation-attributes-tag',
      '  ATTR charset attributes-charset utf-8',
      '  ATTR naturalLanguage attributes-natural-language en',
      '  ATTR uri printer-uri $uri',
      '  ATTR name job-name "ipptool-loopback-probe"',
      '  ATTR mimeMediaType document-format image/png',
      `  FILE "${pngFile}"`,
      '  STATUS successful-ok',
      '  EXPECT job-id OF-TYPE integer WITH-VALUE >0',
      '  EXPECT job-state OF-TYPE enum WITH-VALUE 9',
      '}',
      '',
    ].join('\n'),
  )

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const srv = yield* startVirtualIppServer(spoolDir)
        const { stdout } = yield* Effect.promise(() =>
          promisify(execFile)(ipptoolPath, ['-t', srv.httpUrl, testFile], {
            timeout: 10_000,
          }),
        )
        assert.match(stdout, /PASS/)
        const jobs = srv.getFullJobs()
        assert.equal(jobs.length, 1)
        assert.deepEqual(readFileSync(jobs[0].filePath), PNG_1X1)
      }),
    ),
  )
})
