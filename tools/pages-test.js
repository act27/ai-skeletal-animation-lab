// Run against a clean checkout with CHROME set to the Chromium executable.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'
import { serve } from './server.js'
const output = '.local/pages-test'
mkdirSync(output, {recursive:true})
const server = await serve(0)
const host = 'http://127.0.0.1:' + server.address().port
let browser
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    userDataDir: path.resolve('.local/pages-browser'),
    args:['--disable-background-networking','--disable-sync','--no-first-run','--enable-unsafe-swiftshader']
  })
  for (const id of ['live','motion','lab','arena','traverse']) {
    const p = await browser.newPage()
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    p.on('response', r => { if (!r.ok()) errors.push(r.status() + ' ' + r.url()) })
    await p.setRequestInterception(true)
    p.on('request', r => {
      if (r.url().startsWith(host+'/') || /^(blob:|data:)/.test(r.url())) r.continue()
      else { errors.push('Unexpected request'); r.abort() }
    })
    await p.setViewport({width:1440, height:850})
    await p.goto(host + '/' + (id==='lab'?'index':id) + '.html?capture')
    await p.waitForFunction(key => !!window[key] && (key !== 'motion' || window.motion.ready),{timeout:60000},id)
    const result = await p.evaluate(key => {
      const view = window[key]
      if (key === 'lab') {
        view.apply('指节版，前掌滚动，侧面，同相位，冲刺')
        view.seek(52)
        return Object.keys(view.rigs)
      }
      if (key === 'live') {
        view.choose(0,false)
        view.seek(236)
        view.view('oblique')
        return view.report().frame
      }
      if (key === 'motion') return view.seek(212).frame
      view.seek(100)
      return document.querySelector('canvas').width
    },id)
    if (id==='lab') assert.ok(result.includes('NovaGrip'))
    else if (id==='live') assert.equal(result,236)
    else if (id==='motion') assert.equal(result,212)
    else assert.ok(result>0)
    await p.screenshot({path:output+'/'+id+'.jpg', type:'jpeg', quality:91})
    assert.deepEqual(errors,[])
    await p.close()
    console.log('通过', id, result)
  }
} finally {
  await browser?.close()
  server.close()
}
