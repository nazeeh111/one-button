// Exercise the built HTML in an isolated browser. No account or network service.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { parseImport } from '../src/book.js'
import { rehearsal } from '../src/replay.js'

const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
const output='work/browser'
mkdirSync(output,{recursive:true})
const files=new Map([['/',readFileSync('docs/index.html')],['/film.html',readFileSync('docs/film.html')]])
// Serve the two release files from memory. No server, open port or external request.
const base='https://studio.test'
const report={events:[],errors:[],viewports:[]}
const executablePath=process.env.CHROME||(existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined)
let browser
try{
  browser=await chromium.launch({executablePath,headless:true})
  report.browser=browser.version()
  const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:900},serviceWorkers:'block'})
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin===base){
      const body=files.get(url.pathname)
      if(!body)return route.fulfill({status:204})
      return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body})
    }
    if(['blob:','data:'].includes(url.protocol))return route.continue()
    report.errors.push('External resource '+url.origin)
    return route.abort()
  })
  const page=await ctx.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,200))})
  const load=async path=>{
    const response=await page.goto(base+path)
    assert.equal(response.status(),200)
    await page.evaluate(()=>document.fonts.ready)
  }
  const take=async name=>page.screenshot({fullPage:true,path:output+'/'+name+'.png'})
  const press=async()=>page.keyboard.press('Space')
  const inside=async locator=>locator.evaluate(n=>{
    const r=n.getBoundingClientRect()
    return r.y>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth
  })
  const button=id=>page.locator('[data-command="'+id+'"]')
  const viewport=async(w,h)=>{
    await page.setViewportSize({width:w,height:h})
    const stats=await page.evaluate(()=>{
      const rect=id=>{const {x,y,width,height}=document.getElementById(id).getBoundingClientRect();return [x,y,width,height].map(n=>Math.round(n))}
      return {width:innerWidth,height:innerHeight,scroll:document.body.scrollWidth,stage:rect('stage'),deck:rect('deck'),pulse:rect('pulse'),timeline:rect('sequence'),
        clipped:[...document.querySelectorAll('#deck button')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText),font:document.fonts.check('16px Inter')}
    })
    report.viewports.push(stats)
    await take('studio-'+w)
    assert.equal(stats.scroll,w)
    assert.ok(stats.font)
  }
  await load('/')
  await page.locator('#choices [data-command=explore]').waitFor()
  for(const [w,h] of [[1440,900],[1280,800],[1024,768],[768,1024],[390,844],[320,568]])await viewport(w,h)
  await page.setViewportSize({width:1440,height:900})
  assert.deepEqual(report.errors,[])
  // Real-time browser key event. No virtual clock for this first interaction.
  await press()
  await page.locator('[data-lit=true]').waitFor()
  assert.equal(await page.locator('[data-lit=true]').getAttribute('data-command'),'explore')
  await take('scanning')
  await page.keyboard.press('Escape')
  await button('explore').click()
  await button('ideas').click()
  await take('ideas')
  await button('Contrast').click()
  assert.match(await page.locator('#preview-tag').textContent(),/Preview/)
  await button('back').click()
  await page.locator('#deck-home').click()
  assert.equal(await page.locator('.undo').isDisabled(),true)
  const start=new Date('2026-06-01T00:00:00Z')
  await page.clock.install({time:start})
  await page.clock.pauseAt(new Date(start.getTime()+10000))
  await press()
  let switches=1
  const choose=async(id)=>{
    for(let i=0;i<15;i++){
      const current=page.locator('[data-lit=true]')
      const actual=await current.getAttribute('data-command',{timeout:2000})
      if(actual===id){
        assert.ok(await inside(current),'Offscreen target '+id)
        report.events.push({id,choice:await current.innerText(),menu:await page.locator('#menu-title').textContent()})
        await page.clock.fastForward(400)
        await press()
        switches++
        return
      }
      await page.clock.fastForward(2400)
    }
    throw Error('Could not scan to '+id+' from '+await page.locator('#menu-title').innerText())
  }
  for(const row of rehearsal().frames){
    await choose(row.id)
    if(row.id==='hold')await take('path')
    if(row.id==='name-0')await take('learned')
  }
  assert.equal(switches,rehearsal().presses)
  report.replayPresses=switches
  await take('message')
  await choose('studio')
  await choose('export')
  await choose('project')
  await button('save').waitFor()
  const pending=page.waitForEvent('download')
  await choose('save')
  const file=await pending
  const saved=parseImport(readFileSync(await file.path(),'utf8')).project
  assert.deepEqual(saved,rehearsal().message)
  report.message=saved.clips[0].caption
  await page.reload()
  assert.equal(await page.locator('#title').textContent(),saved.title)
  await button('words').click()
  await button('library').click()
  assert.equal(await button('word-0').count(),1)
  await page.locator('#deck-home').click()
  await page.locator('#toolbar .outline').click()
  await button('player').click()
  const downloading=page.waitForEvent('download')
  await button('save').click()
  const html=readFileSync(await (await downloading).path())
  files.set('/personal.html',html)
  assert.ok(!html.toString().includes('I changed my mind.'))
  await load('/personal.html')
  assert.equal(await page.locator('h1').textContent(),saved.title)
  assert.equal(await page.locator('canvas').getAttribute('aria-label'),report.message)
  await press()
  assert.equal(await page.locator('button').textContent(),'Pause')
  await press()
  await load('/film.html')
  await take('player')
  await press()
  assert.equal(await page.locator('button').textContent(),'Pause')
  await page.clock.fastForward(1000)
  await press()
  assert.equal(await page.locator('button').textContent(),'Resume')
  report.player=true
  await load('/?switch=click')
  await page.mouse.click(12,12)
  await page.clock.fastForward(400)
  await page.mouse.click(12,12)
  assert.equal(await page.locator('#menu-title').textContent(),'Choose a phrase')
  report.clickSwitch=true
  assert.deepEqual(report.errors,[])
  console.log('Browser tests passed',report.browser,report.replayPresses,'pulses')
}finally{
  writeFileSync(output+'/report.json',JSON.stringify(report,null,2))
  await browser?.close()
}
