// What comes over Bluetooth is not trusted: a broken or crafted message must not reach the page.
// Run with: node --test test/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPanel } from './load.mjs'

const ASSETS = new URL('../app/src/main/assets/designs/', import.meta.url)
const SOURCE = new URL('../app/src/main/java/io/github/fattoni/padelpuntopanel/BlePanel.kt', import.meta.url)
const page = loadPanel('de')
const msg = (over = {}) => ({ v: 1, p: ['15', '0'], g: [1, 0], s: [], ...over })

test('messages of the watch are valid: sets, tiebreak set, match tiebreak', () => {
  assert.equal(page.validMessage(msg()), true)
  assert.equal(page.validMessage(msg({ s: [{ g: [6, 4] }, { g: [7, 6], t: [7, 4] }, { t: [10, 8], m: 1 }] })), true)
  assert.equal(page.validMessage(msg({ v: 2 })), true, 'a newer format is shown as far as possible')
})

test('a version that is no whole number is dropped (Android and the page read 1e999 differently)', () => {
  const crafted = JSON.parse('{"v":1e999,"p":["15","0"],"g":[0,0],"s":[]}')
  assert.equal(crafted.v, Infinity)
  assert.equal(page.validMessage(crafted), false)
  for (const v of [0, -1, 1.5, '1', null, undefined]) assert.equal(page.validMessage(msg({ v })), false, String(v))
})

test('games and sets must be counts, so no text can get into the page', () => {
  const html = '<img src=x onerror=Panel.forgetWatch()>'
  for (const over of [
    { g: [html, 0] },
    { g: [1] },
    { g: [-1, 0] },
    { g: [1.5, 0] },
    { s: [{ g: [html, 0] }] },
    { s: [{ g: [6, 4], t: [html, 0] }] },
    { s: [{ t: [html, 0], m: 1 }] },
    { s: [{ m: 1, g: [6, 4] }] },
    { s: [null] },
    { s: 'x' },
  ])
    assert.equal(page.validMessage(msg(over)), false, JSON.stringify(over))
})

test('winner and server must be a team, else the designs would break', () => {
  for (const w of [0, 1, -1, null]) assert.equal(page.validMessage(msg({ w, sv: 1 })), true, 'w ' + w)
  for (const w of [2, 5, '0', 0.5]) assert.equal(page.validMessage(msg({ e: 'game', w })), false, 'w ' + w)
  for (const sv of [-1, 2, '1', null]) assert.equal(page.validMessage(msg({ sv })), false, 'sv ' + sv)
})

test('the designs put nothing from a message in as HTML', () => {
  for (const file of ['band.html', 'board.html', 'duel.html', 'arena.html', 'court.html', 'led.js'])
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(readFileSync(new URL(file, ASSETS), 'utf8')), file)
})

test('BlePanel passes on only what it could read itself, from the paired watch', () => {
  const kt = readFileSync(SOURCE, 'utf8')
  const body = kt.slice(kt.indexOf('private fun received'), kt.indexOf('private val manager'))
  assert.match(body, /catch \(e: Exception\) \{\s*return true\s*\}/, 'unreadable text is dropped')
  assert.match(body, /foreign_watch\)\)\s*return false/, 'another watch gets a write error (#0015)')
  assert.match(body, /onScore\(msg\.toString\(\)\)/, 'the page gets what Android read')
  assert.ok(!/onScore\(text\)/.test(body))
})

test('the app opens the first design of the list until another is chosen', () => {
  const index = readFileSync(new URL('../index.html', ASSETS), 'utf8')
  const list = readFileSync(new URL('panel.js', ASSETS), 'utf8')
  assert.equal(index.match(/let design = '(\w+\.html)'/)[1], list.match(/const DESIGNS = \[\s*\{ file: '(\w+\.html)'/)[1])
})

test('only a device that has shown the key of the paired watch counts as connected, others are cut', () => {
  const kt = readFileSync(SOURCE, 'utf8')
  assert.match(kt, /check, watchName, proven\.isNotEmpty\(\)\)/)
  const body = kt.slice(kt.indexOf('private fun received'), kt.indexOf('private val manager'))
  assert.ok(body.indexOf('return false') < body.indexOf('proven.add'), 'the key is checked first')
  assert.match(kt, /device\.address in proven\) return@postDelayed[\s\S]{0,200}server\?\.connect\(device, false\)\s+server\?\.cancelConnection\(device\)/)
})
