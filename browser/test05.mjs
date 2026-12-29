import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import * as Effect from 'effect/Effect'
import { bindings, identity, resetMemory } from './src/study05/bindings.ts'
import { saveAndRetrieve } from './src/study05/workflow.ts'

const file = path => new URL(path, import.meta.url)
const asset = name => readFileSync(file('../studies/frame-05/' + name))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const input = asset('party.webp')
assert.deepEqual(input, readFileSync(file('../studies/frame-04/shared/party.webp')))
const a = identity('campaign', 'A')
const execute = (scenario, bytes) => Effect.runPromise(
  saveAndRetrieve(scenario, bytes).pipe(Effect.provide(bindings(a, 'memory')), Effect.flip),
)
const attempt = (scenario, bytes) => Effect.runPromise(
  saveAndRetrieve(scenario, bytes).pipe(Effect.provide(bindings(a, 'memory'))),
)
assert.equal((await attempt(a, input)).status, 'accepted')
assert.equal((await execute(identity('campaign', 'B'), input))._tag, 'UnknownBooth')
assert.equal((await execute({...a, boothId:'B'}, input))._tag, 'UnknownBooth')
assert.equal((await execute(a, input.subarray(5)))._tag, 'OriginalConflict')
assert.equal((await attempt(a, input)).status, 'duplicate')
resetMemory()

const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium'})
try {
  const context = await browser.newContext()
  await context.route('**/*', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/') { return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Workflow</title>'}) }
    if (path === '/engine.js') { return route.fulfill({contentType:'text/javascript',body:asset('engine.js')}) }
    if (path === '/party.webp') { return route.fulfill({contentType:'image/webp',body:input}) }
    return route.abort()
  })
  const open = async () => {
    const page = await context.newPage()
    await page.goto('https://frame05.invalid/')
    return (name, ...args) => page.evaluate(async ([name, ...args]) =>
      (await import('/engine.js'))[name](...args), [name, ...args])
  }
  const first = await open()
  const second = await open()
  const cases = [
    ['birthday', 'A', 'memory'],
    ['birthday', 'A', 'device'],
    ...Array.from('ABCDE', s => ['festival', s, 'device']),
    ...Array.from('ABC', s => ['campaign', s, 'device']),
  ]
  const runs = await Promise.all(cases.map((args,i) => (i % 2 ? first : second)('run', ...args)))
  const workflow = sha(readFileSync(file('src/study05/workflow.ts')))
  for (const run of runs) {
    assert.equal(run.source, workflow)
    assert.equal(run.digest, sha(input))
    assert.equal(run.verified, true)
    assert.equal(run.status, 'accepted')
    assert.equal(run.symbol, 'saveAndRetrieve')
  }
  assert.equal(new Set(runs.slice(1).map(r => r.photoId)).size, 9)
  assert.equal(new Set(runs.slice(2,7).map(r => r.eventId)).size, 1)
  assert.equal(new Set(runs.slice(7).map(r => r.eventId)).size, 3)
  const duplicate = await first('run', ...cases[2])
  assert.equal(duplicate.status, 'duplicate')
  const {originalDigest, derivativeDigest, verified, image} = await first('sticker', ...cases[1])
  assert.ok(verified && image.startsWith('data:image/png;base64,'))
  assert.notEqual(originalDigest, derivativeDigest)
  assert.equal(originalDigest, sha(input))
  const review = (index, action) => first('moderate', ...cases[index], action)
  await assert.rejects(review(1,'prepare'))
  await assert.rejects(review(7,'approve'))
  assert.deepEqual(await review(7,'favourite'), {favourite:true,prepared:false,approved:false})
  assert.equal((await review(7,'prepare')).approved,false)
  assert.equal((await review(7,'approve')).approved,true)
  assert.equal((await review(8,'read')).approved,false)
  assert.equal((await second('moderate', ...cases[7], 'read')).approved,true)
  assert.equal((await review(7,'withdraw')).approved,false)
  assert.equal((await first('run', ...cases[7])).status,'duplicate')
  assert.equal(await second('exists', ...cases[0]), true)
  await Promise.all(context.pages().map(page => page.reload()))
  assert.equal(await second('exists', ...cases[0]),false)
  for (const args of cases.slice(1)) { assert.equal(await second('exists', ...args),true) }
  await first('clearStudy')
  assert.equal(await second('exists', ...cases[1]),false)
  const evidence = {
    version:1, specimen:'FRAME', profile:'frame-05', pins:{effect:'4.2.0', chromium:browser.version()},
    capability:'save and retrieve', implementation:'browser/src/study05/workflow.ts#saveAndRetrieve',
    authority:'local scenario selection, no user authentication', owner:'browser profile',
    mode:'recorded local browser execution',
    plan:{resources:[], edges:[], outputs:[], provenance:'no infrastructure planner invoked'},
    runtime:{bindings:runs.map(r=>r.bindings), provenance:'same-origin isolated Playwright context, two pages'},
    receipt:{operation:'saveAndRetrieve', outcome:'verified', error:null, provenance:'browser/test05.mjs',
      runs, sticker:{originalDigest,derivativeDigest,verified},
      checks:['cross-event and cross-station refusal in Node','conflicting bytes refused in Node',
        'repeated browser save is duplicate','reload loses memory and retains nine device records',
        'campaign approvals independent','withdrawal preserves original','study reset']},
    comparison:{workflow,fixture:sha(input),limits:['logical isolation','no thumbnail processing','no cloud or throughput test']},
  }
  if (process.argv.includes('--record')) {
    writeFileSync(file('../docs/studies/frame-05/workflow.json'), JSON.stringify(evidence,null,2)+'\n')
  }
  console.log(browser.version(), runs.length, 'runs passed', evidence.receipt.checks)
} finally { await browser.close() }
