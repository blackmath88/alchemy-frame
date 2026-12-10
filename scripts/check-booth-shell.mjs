import assert from 'node:assert/strict'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const origin = new URL(process.env.FRAME_ACCEPTANCE_URL || 'http://127.0.0.1:41820/')
assert.ok(['127.0.0.1','localhost'].includes(origin.hostname))
const evidence = process.env.FRAME_PROOF_DIR || await mkdtemp(join(tmpdir(), 'frame-booth-shell-'))
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch({channel:'chrome'})
try {
  const context = await browser.newContext({viewport:{width:1366,height:900}})
  context.setDefaultTimeout(15_000)
  const open = async search => {
    const page = await context.newPage()
    await page.goto(new URL(search, origin).href)
    return page
  }
  const station = await open('?mode=festival&station=A')
  const b = await open('?mode=festival&station=B')
  await open('?mode=festival&view=stage')
  const operator = await open('?mode=festival&view=operator')
  const wall = operator.locator('.festival-control')
  await wall.getByText('1 display client checked in', {exact:true}).waitFor()
  for (const id of ['A','B']) await wall.locator('article').filter({has:operator.getByRole('link',{name:'Open station '+id,exact:true})}).getByText(/1 checked in/).waitFor()
  await station.bringToFront()
  const display = station.locator('#booth-display')
  await display.getByRole('button',{name:'Full screen',exact:true}).click()
  await station.waitForFunction(() => document.fullscreenElement?.id === 'booth-display' || document.querySelector('.expanded-display'))
  await display.getByRole('button',{name:'Exit full screen',exact:true}).click()
  await station.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.expanded-display'))
  await display.getByRole('button',{name:'Instant'}).click()
  await display.getByRole('button',{name:'Take photo'}).click()
  await display.getByRole('button',{name:'Save',exact:true}).click()
  const original = await display.getByAltText(/Saved photograph/).getAttribute('src')
  await wall.getByAltText('Latest saved photo at station A').waitFor()
  await station.evaluate(() => { window.print = () => { window.__printSource = document.getElementById('frame-print-sheet').src } })
  await display.getByRole('button',{name:'Print photo…'}).click()
  await station.waitForFunction(() => Boolean(window.__printSource))
  assert.equal(await station.evaluate(() => window.__printSource), original)
  await station.emulateMedia({media:'print'})
  assert.equal(await display.isVisible(), false)
  assert.equal(await station.locator('#frame-print-sheet').isVisible(), true)
  if (process.env.FRAME_PRINT_PROOF) await station.pdf({path:process.env.FRAME_PRINT_PROOF,format:'A4'})
  await station.emulateMedia({media:'screen'})
  await station.evaluate(() => dispatchEvent(new Event('afterprint')))
  assert.equal(await station.locator('#frame-print-sheet').count(),0)
  await operator.screenshot({path:join(evidence, 'festival-control-desktop.png')})
  await operator.setViewportSize({width:390,height:844})
  await operator.screenshot({path:join(evidence, 'festival-control-mobile.png')})
  await b.close()
  console.log('Fullscreen enter/exit, in-display controls, original-only print sheet and cleanup; two booth tabs, stage presence, and live latest-photo update passed.')
} finally {
  await browser.close()
}
