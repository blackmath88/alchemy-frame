// Run against the assembled Lab so nested assets and returns are exercised too.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const base = new URL(process.env.FRAME_LAB_URL || 'http://127.0.0.1:43334/')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname), 'Use a local Lab build')
const directory = process.env.FRAME_PROOF_DIR || await mkdtemp(join(tmpdir(), 'frame-lab-evidence-'))
const browser = await chromium.launch({channel: 'chrome'})
const sha = src => createHash('sha256').update(Buffer.from(src.split(',')[1], 'base64')).digest('hex')
const measured = []
await mkdir(directory, {recursive:true})
try {
  for (const [viewport, width, height] of [['desktop',1440,900], ['mobile',390,844]]) {
    const context = await browser.newContext({viewport:{width,height}, reducedMotion:'reduce'})
    const errors = [], external = []
    context.on('request', request => {
      const url = new URL(request.url())
      if (['http:','https:'].includes(url.protocol) && url.origin !== base.origin) external.push(url.origin)
    })
    context.on('page', p => p.on('pageerror', e => errors.push(e.message)))
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    const button = (p,name) => p.getByRole('button', {name,exact:true})
    const snap = async (p,name,section) => {
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name+' overflows')
      if (section) await section.evaluate(el => el.scrollIntoView({block:'start'}))
      else await p.evaluate(() => scrollTo(0,0))
      await p.screenshot({path:join(directory,name+'-'+viewport+'.png'),mask:[p.locator('.guest-claim-disclosure'),p.getByRole('textbox',{name:/claim|ticket/i})]})
    }
    const product = new URL('frame/index.html', base)
    const route = async (p, query) => p.goto(new URL(query, product).href)
    const waitForReplay = async p => {
      await p.waitForFunction(() => [...document.querySelectorAll('video')].some(v => v.videoWidth > 0 && v.readyState >= 2))
    }
    const shoot = async p => {
      await waitForReplay(p)
      await button(p,'Instant').click()
      await button(p,'Take photo').click()
      const source = await p.getByAltText(/Captured preview/).getAttribute('src')
      await button(p,'Save').click()
      assert.equal(await p.getByAltText(/Saved photograph/).getAttribute('src'),source)
      return source
    }
    await page.goto(base.href)
    await page.getByRole('link',{name:/FRAME · Birthday photo booth/}).focus()
    await page.keyboard.press('Enter')
    await waitForReplay(page)
    assert.equal(new URL(page.url()).pathname, product.pathname)
    await snap(page,'birthday-booth')
    const birthday = await shoot(page)
    await page.getByText('What does one booth need?',{exact:true}).click()
    await snap(page,'birthday-infrastructure',page.locator('.experience-explainer'))
    await page.getByRole('link',{name:'Album',exact:true}).first().click()
    await page.reload()
    await page.waitForFunction(src => [...document.images].some(image => image.src === src),birthday)
    assert.ok(await page.locator('img').evaluateAll((imgs,src)=>imgs.some(img=>img.src===src),birthday),'Birthday album did not retain the original')
    await page.goto(base.href)
    await page.getByRole('link',{name:/FRAME · Lakeside Festival control room/}).click()
    await page.getByRole('heading',{name:/festival (overview|control room)/i}).first().waitFor()
    await snap(page,'festival-overview')
    const station = await context.newPage()
    const stage = await context.newPage()
    await route(stage,'?mode=festival&view=stage')
    await station.goto(await page.getByRole('link',{name:'Open station A',exact:true}).getAttribute('href').then(href=>new URL(href,page.url()).href))
    await waitForReplay(station)
    await snap(station,'visitor-station')
    const visitorOriginal = await shoot(station)
    const ticket = await station.locator('.guest-claim-disclosure .mono-quiet').textContent()
    assert.ok(ticket && ticket.length > 8)
    await route(station,'?mode=festival&view=booth&station=B')
    const second = await shoot(station)
    assert.notEqual(second,visitorOriginal)
    const register = button(page,'Register artist booth')
    if (await register.isVisible()) await register.click()
    await route(station,'?mode=festival&view=booth&station=E')
    const artist = await shoot(station)
    assert.equal(await stage.getByAltText(/Approved photo/).count(),0)
    await button(page,'Process for review').first().click()
    await button(page,'Approve for stage').first().click()
    await stage.getByAltText(/Approved photo/).waitFor()
    await snap(stage,'stage-display')
    await snap(page,'festival-active')
    await page.getByText('What changes at the festival?',{exact:true}).click()
    await snap(page,'festival-infrastructure',page.locator('.experience-explainer'))
    const visitor = await context.newPage()
    await route(visitor,'?mode=festival&view=claim')
    await visitor.getByRole('textbox',{name:/claim|ticket/i}).fill(ticket)
    await button(visitor,'Retrieve original').click()
    const claimed = await visitor.getByAltText('Claimed original').getAttribute('src')
    assert.equal(claimed,visitorOriginal)
    await snap(visitor,'visitor-retrieval')
    await button(page,'Withdraw from stage').first().click()
    await stage.getByAltText(/Approved photo/).waitFor({state:'detached'})
    await visitor.getByRole('textbox',{name:/claim|ticket/i}).fill('unissued-test-ticket')
    await button(visitor,'Retrieve original').click()
    await visitor.getByAltText('Claimed original').waitFor({state:'detached'})
    assert.deepEqual(errors,[], 'Uncaught browser errors')
    assert.deepEqual(external,[], 'Unexpected external media or API request')
    measured.push({viewport,birthday:sha(birthday),stationA:sha(visitorOriginal),stationB:sha(second),artist:sha(artist),visitorRetrieved:sha(claimed)})
    await context.close()
  }
  console.log(JSON.stringify(measured,null,2))
} finally {
  await browser.close()
}
