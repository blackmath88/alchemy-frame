// npm ci in the FRAME root installs the pinned driver. Serve browser/dist locally.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'

const base = new URL(process.env.FRAME_ACCEPTANCE_URL || 'http://127.0.0.1:42684/')
assert.equal(base.hostname,'127.0.0.1')
const directory = process.env.FRAME_PROOF_DIR || await mkdtemp(join(tmpdir(), 'frame-lab-shell-'))
await mkdir(directory, {recursive:true})
const browser = await chromium.launch({channel:'chrome'})
const checks = []
try {
  for (const width of [1440,390,320]) {
    const context = await browser.newContext({viewport:{width,height:width===1440 ? 900 : 844}})
    const errors = [], external = []
    context.on('request', req => {
      if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== base.origin) external.push(req.url())
    })
    context.on('page', p => p.on('pageerror',error => errors.push(error.message)))
    const page = await context.newPage()
    page.setDefaultTimeout(8000)
    const link = name => page.getByRole('link',{name,exact:true})
    const button = name => page.getByRole('button',{name,exact:true})
    const snap = async (name, selector) => {
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' horizontal overflow')
      if (selector) await page.locator(selector).evaluate(el=>el.scrollIntoView({block:'start'}))
      else await page.evaluate(()=>scrollTo(0,0))
      await page.screenshot({path:join(directory,name+'-'+width+'.png'),mask:[page.locator('.guest-claim-disclosure')]})
    }
    await page.goto(new URL('?mode=festival',base).href)
    await link('Open Main Gate on the map').waitFor()
    assert.equal(await page.locator('video').count(),0)
    await snap('grounds')
    await link('Open Sound Meadow on the map').focus()
    await page.keyboard.press('Enter')
    await page.getByRole('heading',{name:'Sound Meadow',exact:true}).waitFor()
    await link('← Festival grounds').click()
    await link('Monitor wall').click()
    await page.waitForFunction(()=>document.querySelectorAll('.monitor-wall video').length===4)
    assert.equal(await page.locator('.monitor-wall .venue-station').last().locator('video').count(),0)
    await button('Register artist booth').click()
    await page.waitForFunction(()=>document.querySelectorAll('.monitor-wall video').length===5)
    await page.locator('.monitor-wall').evaluate(el=>el.scrollIntoView({block:'start'}))
    if (width===1440) await page.waitForFunction(()=>[...document.querySelectorAll('.monitor-wall video')].every(v=>v.currentTime>0.15 && !v.paused))
    else await page.waitForFunction(()=>[...document.querySelectorAll('.monitor-wall video')].some(v=>v.currentTime>0.15 && !v.paused))
    const simultaneous = await page.locator('.monitor-wall video').evaluateAll(videos=>videos.filter(v=>!v.paused && v.currentTime>0).length)
    await snap('wall','.perspective-switch')
    await page.evaluate(()=>{window.testReplayNodes=[...document.querySelectorAll('.monitor-wall video')];document.querySelector('.experience-explainer').scrollIntoView()})
    await page.waitForFunction(()=>window.testReplayNodes.every(v=>v.paused && !v.hasAttribute('src')))
    await page.locator('.monitor-wall').evaluate(el=>el.scrollIntoView({block:'start'}))
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForFunction(()=>window.testReplayNodes.every(v=>!v.hasAttribute('src')))
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.waitForFunction(()=>window.testReplayNodes.some(v=>v.currentTime>0 && !v.paused))
    await link('Open station E').click()
    await page.waitForFunction(()=>window.testReplayNodes.every(v=>!v.isConnected && !v.hasAttribute('src') && v.paused))
    await page.getByRole('heading',{name:'Artist Lounge',exact:true}).waitFor()
    await button('Instant').click()
    await page.locator('#booth-display video').scrollIntoViewIfNeeded()
    await page.waitForFunction(()=>document.querySelector('#booth-display video')?.readyState>=2)
    await button('Take photo').click()
    const draft = await page.getByAltText(/Captured preview/).getAttribute('src')
    await button('Save').click()
    assert.equal(await page.getByAltText(/Saved photograph/).getAttribute('src'), draft)
    await link('← Monitor wall').click()
    assert.equal(await page.getByAltText('Latest saved photo at station E').getAttribute('src'),draft)
    assert.equal(await page.getByAltText('Approved stage photograph').count(),0)
    await button('Process for review').click()
    await button('Approve for stage').click()
    assert.equal(await page.getByAltText('Approved stage photograph').getAttribute('src'),draft)
    const steps = await page.locator('.ee-flow summary strong').allTextContents()
    assert.deepEqual(steps,['Capture','Save','Process','Deliver'])
    for(const dim of ['Shape','Connectivity','Time','Lifecycle','Governance','Volume']) {
      await button(dim).click()
      await page.getByRole('button',{name:dim,exact:true,pressed:true}).waitFor()
      assert.deepEqual(await page.locator('.ee-flow summary strong').allTextContents(),steps)
    }
    await page.locator('.ee-flow li').nth(1).locator('summary').click()
    assert.match(await page.locator('.ee-flow li').nth(1).innerText(),/Album receipt · accepted · /)
    await button('Governance').click()
    await snap('comparison','.experience-explainer')
    await button('Full screen app').click()
    await page.waitForFunction(()=>document.fullscreenElement?.id==='frame-application' || document.querySelector('.frame-window-expanded'))
    const fullscreenResult = await page.evaluate(()=>document.fullscreenElement ? 'native fullscreen' : 'expanded browser viewport')
    if (fullscreenResult==='native fullscreen') await button('Exit full screen').click()
    else {
      assert.equal(await page.locator('#frame-application').evaluate(el=>Math.round(el.getBoundingClientRect().height)),width===1440 ? 900 : 844)
      await page.keyboard.press('Escape')
      await page.locator('.frame-window-expanded').waitFor({state:'detached'})
    }
    const popupPending = context.waitForEvent('page')
    await link('Open standalone ↗').click()
    const popup = await popupPending
    await popup.locator('.monitor-wall').waitFor()
    assert.equal(await popup.locator('.experience-explainer').count(),0)
    await popup.close()
    await page.goto(new URL('?mode=birthday',base).href)
    await page.getByRole('heading',{name:'Leni’s Birthday'}).waitFor()
    await snap('birthday')
    assert.deepEqual(errors,[])
    assert.deepEqual(external,[])
    checks.push({width,registeredStationDecoders:5,observedPlayingTogether:simultaneous,inactiveArtistDecoders:0,
      offscreenSources:0,reducedMotionSources:0,retainedSourcesAfterNavigation:0,stageOriginalSha256:createHash('sha256').update(Buffer.from(draft.split(',')[1],'base64')).digest('hex'),
      stageRequiredApproval:true,fullscreenResult,workflow:steps,scalingDimensionsChecked:6,externalRequests:external,uncaughtErrors:errors})
    await context.close()
  }
  const evidence = {
    version:1,specimen:'FRAME',profile:'Birthday and Lakeside browser workspaces',
    pins:{foldkit:'0.170.0',effect:'4.2.0',playwright:'1.56.1',chromium:browser.version()},
    capability:'Switch perspectives, preserve originals, moderate stage output and inspect receipts',
    implementation:'Foldkit browser application, local scenic video and IndexedDB',
    authority:'Synthetic same-profile station and organiser roles',owner:'Local browser profile',mode:'offline static',
    plan:{resources:[],edges:[],outputs:[],provenance:'No provisioning operation in this check'},
    runtime:{bindings:['Local scenic replay','IndexedDB'],provenance:'Built application on loopback, driven by Chromium'},
    receipt:{operation:'Review and publish one saved artist photograph at each width',outcome:'passed',error:null,provenance:'Observed DOM, retained media elements, image bytes and outgoing requests',viewports:checks},
    comparison:{workflowStages:4,scalingDimensions:6},
  }
  await writeFile(join(directory,'browser-receipt.json'),JSON.stringify(evidence,null,2)+'\n')
  console.log(JSON.stringify(evidence,null,2))
} finally { await browser.close() }
