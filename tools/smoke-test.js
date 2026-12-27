import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { serve } from './server.js'
import { build } from './motor-replay.js'
import { instantiate, liveProfiles } from '../src/core/live-motion.js'
import { sessionFor } from '../src/core/live-session.js'
import { presets, compileIntents } from '../src/core/intents.js'

const asset = name => readFileSync('assets/motion/' + name)
const catalog = JSON.parse(asset('catalog.json'))
const clips = catalog.actors.flatMap(actor => actor.clips)
assert.equal(clips.length, 65)
assert.equal(new Set(clips.map(c => c.sourceSHA256)).size, 59)
for (const actor of catalog.actors) {
  const bytes = asset(actor.file)
  assert.equal(bytes.length, actor.bytes)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), actor.sha256)
}
console.log('三个角色文件完整，65 组动作，59 个不同来源片段')

const bank = await build()
const info = JSON.parse(asset('sole.json'))
assert.equal(compileIntents('先走两秒半，起跑一秒，停半秒').total, 240)
assert.throws(() => compileIntents('跑，飞起来，停'))
for (const [profile, config] of Object.entries(liveProfiles)) {
  const motor = instantiate(bank, info, config)
  const session = sessionFor({ bank, lib: bank.lib, db: bank.db, motor, profile })
  for (const [, words] of presets) {
    session.run(words)
    const end = session.seek(session.total)
    assert.ok(end.pose.length && end.pose.every(Number.isFinite))
    session.seek(120)
    session.interrupt('stop')
    const after = session.seek(168)
    const saved = session.save()
    assert.equal(saved.events.at(-1).frame, 120)
    assert.equal(saved.controller, profile)
    session.restore(saved)
    const again = session.seek(saved.total)
    assert.equal(again.index, after.index)
    assert.deepEqual(again.pose, after.pose)
  }
  console.log(profile, '通过五组脚本、回退打断和输入记录重放')
}

const server = await serve(0)
try {
  const base = 'http://127.0.0.1:' + server.address().port
  for (const file of ['index.html','arena.html','traverse.html','motion.html','live.html']) {
    const page = await fetch(base + '/' + file)
    assert.equal(page.status, 200, file)
    const script = (await page.text()).match(/src="(\/?dist\/[^"]+\.js)"/)?.[1]
    assert.ok(script, file)
    const bundle = await fetch(new URL(script, base))
    assert.equal(bundle.status, 200, script)
    await bundle.arrayBuffer()
  }
  for (const blocked of ['.git/config','.env','.local/secret','tools/server.js']) {
    assert.equal((await fetch(base + '/' + blocked)).status, 404)
  }
  console.log('五个入口及其脚本全部可读，项目内部目录不可直接访问')
} finally {
  server.close()
}
