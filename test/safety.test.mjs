// What comes over Bluetooth is not trusted: a broken or crafted message must not reach the page.
// Run with: node --test test/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadPanel, plain } from './load.mjs'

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

test('points must be labels of the watch', () => {
  for (const p of [['40', 'AD'], ['0', '15'], ['12', '11'], [7, 6], ['', '']]) assert.equal(page.validMessage(msg({ p })), true, JSON.stringify(p))
  for (const p of [[{}, {}], [null, '0'], ['<b>', '0'], ['', '0'], ['1000', '0'], [-1, 0], [1.5, 0], [[], []], [true, '0']])
    assert.equal(page.validMessage(msg({ p })), false, JSON.stringify(p))
  assert.equal(page.validMessage(msg({ g: [1e308, 0] })), false, 'huge count')
  assert.equal(page.validMessage(msg({ s: Array(6).fill({ g: [6, 4] }) })), false, 'too many sets')
})

test('a broken extra field falls back to its default, the score is still shown', () => {
  const show = (over) => plain(page.toState(page.tidyMessage(msg(over))))
  const normal = show({})
  assert.deepEqual(show({ n: [{}, ['x']], c: {}, h: 5, r: 'x', t: 'abc', e: {}, id: [] }), normal)
  assert.equal(show({ n: ['A'.repeat(150), 'SMASHERS'] }).teams[0].name, 'A'.repeat(24))
  assert.equal(show({ n: ['A', 'SMASHERS'] }).teams[1].name, 'SMASHERS')
  for (const e of ['constructor', '__proto__']) assert.equal(show({ e, w: 0 }).win, null, e)
  assert.deepEqual(show({ h: { k: 'deuceN', n: {} } }).hint, show({ h: { k: 'deuce' } }).hint)
  assert.equal(page.tidyMessage(msg({ t: -5 })).t, 0)
})

test('no value in any field makes the page fail or shows anything but text', () => {
  const odd = [null, true, 0, -1, 1.5, 1e308, '', 'x', '__proto__', [], {}, [{}, {}], [null, null], { toString: 1, valueOf: 1 },
    { k: {} }, { k: 'tb' }, { k: 'deuceN', n: { toString: 1 } }, { gs: { valueOf: 1 }, b: {}, d: [] }]
  let shown = 0
  for (const field of ['v', 'id', 'e', 'w', 'n', 'c', 'p', 'g', 's', 'sv', 'h', 't', 'r', 'sw', 'k'])
    for (const x of odd)
      for (const base of [{}, { p: ['40', '0'] }, { p: ['6', '5'], h: { k: 'tb' } }, { p: ['', ''], e: 'match', w: 0, s: [{ g: [6, 4] }] }]) {
        const m = JSON.parse(JSON.stringify(msg({ ...base, [field]: x })))
        const why = `${field}: ${JSON.stringify(x)}`
        if (!page.validMessage(m)) continue
        const s = page.toState(page.tidyMessage(m))
        shown++
        for (const text of [s.teams[0].name, s.teams[1].name, s.winWord, s.hint ? s.hint[0] : '']) assert.equal(typeof text, 'string', why)
        assert.ok(s.teams.every((team) => team.name && team.color), why)
      }
  assert.ok(shown > 500, String(shown))
})

test('no other app can place itself into the task of Panel', () => {
  const manifest = readFileSync(new URL('../app/src/main/AndroidManifest.xml', import.meta.url), 'utf8')
  assert.match(manifest, /<activity[^>]*android:taskAffinity=""/)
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
