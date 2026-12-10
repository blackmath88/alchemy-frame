import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const entry = new URL(process.env.FRAME_ACCEPTANCE_URL ?? 'http://127.0.0.1:41820/?mode=birthday')
assert.ok(['localhost', '127.0.0.1'].includes(entry.hostname), 'Use a local FRAME review instance')
if (!entry.searchParams.has('mode')) entry.searchParams.set('mode', 'birthday')
const profile = await mkdtemp(join(tmpdir(), 'frame-originals-browser-'))
const launch = async () => {
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chrome',
    headless: true,
    acceptDownloads: true,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  })
  context.setDefaultTimeout(15_000)
  return context
}

function photoBytes(dataUrl) {
  assert.ok(dataUrl?.startsWith('data:image/png;base64,'), 'Expected the captured PNG original')
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
}

let context
try {
  context = await launch()
  const page = await context.newPage()
  await page.goto(entry.href)
  await page.getByRole('button', { name: /Enable webcam/i }).click()
  await page.getByRole('button', { name: /Stop webcam/i }).waitFor()
  await page.getByRole('button', { name: 'Instant', exact: true }).click()
  await page.getByRole('button', { name: 'Take photo', exact: true }).click()
  const draft = photoBytes(await page.getByRole('img', { name: /Captured preview/i }).getAttribute('src'))
  const digest = createHash('sha256').update(draft).digest('hex')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const saved = page.getByRole('img', { name: /Saved photograph/i })
  assert.ok(photoBytes(await saved.getAttribute('src')).equals(draft), 'Save changed the reviewed bytes')

  async function reopenAndVerify(tab) {
    await tab.getByRole('button', { name: /View saved photo #1/i }).click()
    const stored = await tab.getByRole('img', { name: /Saved photograph/i }).getAttribute('src')
    assert.ok(photoBytes(stored).equals(draft), 'Stored bytes differ from the reviewed capture')
    const pending = tab.waitForEvent('download')
    await tab.getByRole('link', { name: 'Download original', exact: true }).click()
    const download = await pending
    assert.match(download.suggestedFilename(), /\.png$/i)
    assert.ok((await readFile(await download.path())).equals(draft), 'Download changed the original')
  }

  await page.reload()
  await reopenAndVerify(page)
  await context.close()
  context = await launch()
  const reopened = await context.newPage()
  await reopened.goto(entry.href)
  await reopenAndVerify(reopened)
  console.log(JSON.stringify({ source: 'Chromium generated video', bytes: draft.length, mime: 'image/png', sha256: digest, verified: ['draft', 'save', 'reload', 'browser restart', 'download'] }))
} finally {
  await context?.close()
  await rm(profile, { recursive: true, force: true })
}
