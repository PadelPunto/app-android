// The scoreboard's own logic (designs/*.js), without a tablet: languages and what a message
// of the watch turns into. Run with: node --test test/
// The rules themselves are checked against the watch's scoring in watch-zepp (test/app/tablet.test.mjs).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import vm from 'node:vm'
import { SCRIPTS, pageSource, loadPanel, plain } from './load.mjs'

const DESIGNS = new URL('../app/src/main/assets/designs/', import.meta.url)
const de = loadPanel('de')
const state = (m, p = de) => plain(p.toState(m))
// A message as the watch sends it (PROTOCOL.md); only what differs is given.
const msg = (over = {}) => ({
  v: 1,
  id: 1761951130,
  e: 'point',
  w: null,
  n: ['SMASHERS', ''],
  c: [0, 1],
  p: ['0', '0'],
  g: [0, 0],
  s: [],
  sv: 0,
  h: null,
  t: 60,
  r: { m: 'adv', b: 3, gs: 6, d: 'set' },
  k: 'a1b2c3d4',
  ...over,
})

test('texts: every language has the same keys and placeholders', () => {
  const langs = Object.keys(de.TEXTS)
  assert.deepEqual(langs, ['de', 'en', 'es', 'it', 'fr'])
  const holes = (text) => (text.match(/\{\w+\}/g) || []).sort().join()
  for (const lang of langs) {
    assert.deepEqual(Object.keys(de.TEXTS[lang]).sort(), Object.keys(de.TEXTS.de).sort(), lang)
    for (const [key, text] of Object.entries(de.TEXTS[lang])) {
      assert.ok(text.trim(), `${lang}.${key} is empty`)
      assert.equal(holes(text), holes(de.TEXTS.de[key]), `${lang}.${key}`)
    }
  }
})

test('texts: every key used by the page and the designs exists', () => {
  const used = new Set()
  for (const file of readdirSync(DESIGNS).filter((f) => /\.(js|html)$/.test(f))) {
    const src = readFileSync(new URL(file, DESIGNS), 'utf8')
    for (const m of src.matchAll(/\bt\('(\w+)'|data-t="(\w+)"|\btext: '(\w+)'|\? '(\w+)' : '(\w+)'(?=[,)])/g))
      m.slice(1).forEach((k) => k && used.add(k))
  }
  assert.ok(used.size > 40, 'the keys were found')
  for (const key of used) assert.ok(de.TEXTS.de[key], `no text for ${key}`)
})

// The Panel button right of the logo on the watch's start screen (Padel Punto 2.0.1), in the words
// of each language.
const WATCH_BUTTON = {
  de: 'Panel-Knopf neben dem Logo',
  en: 'Panel button next to the logo',
  es: 'botón Panel junto al logo',
  it: 'pulsante Panel accanto al logo',
  fr: 'bouton Panel à côté du logo',
}

test('texts: the pairing hint names the watch button', () => {
  // The hint in the pairing window also names the options of older watch versions (2.0.0).
  for (const [lang, x] of Object.entries(de.TEXTS)) {
    assert.ok(x.pairHow.includes(WATCH_BUTTON[lang]), `${lang}: pairHow names ${WATCH_BUTTON[lang]}`)
  }
})

// The status line under the page comes from the app (res/values*/strings.xml), the buttons from
// the page. Both follow the language of the tablet, so they must name the same buttons.
const RES = new URL('../app/src/main/res/', import.meta.url)
const androidTexts = (lang) => {
  const xml = readFileSync(new URL((lang === 'en' ? 'values' : 'values-' + lang) + '/strings.xml', RES), 'utf8')
  return Object.fromEntries([...xml.matchAll(/<string name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)].map((m) => [m[1], m[2]]))
}

test('android texts: every language has every message, with the same placeholders', () => {
  const en = androidTexts('en')
  const platzhalter = (t) => (t.match(/%\d\$[sd]/g) || []).sort().join()
  for (const lang of Object.keys(de.TEXTS).filter((l) => l !== 'en')) {
    const x = androidTexts(lang)
    for (const [key, text] of Object.entries(en)) {
      if (key === 'app_name') continue
      assert.ok(x[key], `${lang}: ${key} fehlt`)
      assert.equal(platzhalter(x[key]), platzhalter(text), `${lang}: ${key}`)
    }
  }
})

test('android texts: the messages name the buttons of the page and of the watch', () => {
  for (const [lang, x] of Object.entries(de.TEXTS)) {
    const a = androidTexts(lang)
    assert.ok(a.pairing_how.includes(WATCH_BUTTON[lang]), `${lang}: pairing_how names ${WATCH_BUTTON[lang]}`)
    assert.ok(a.pair_first.includes(x.pair), `${lang}: pair_first names „${x.pair}“`)
    assert.ok(a.confirm_number.includes(x.yes), `${lang}: confirm_number names „${x.yes}“`)
  }
})

test('language: the tablet language, ?lang= before it, English for any other', () => {
  assert.equal(loadPanel('de-DE').LANG, 'de')
  assert.equal(loadPanel('fr-FR').LANG, 'fr')
  assert.equal(loadPanel('pt-BR').LANG, 'en')
  assert.equal(loadPanel('', '').LANG, 'en')
  assert.equal(loadPanel('de-DE', '?demo&lang=it').LANG, 'it')
  assert.equal(loadPanel('de-DE', '?lang=xx').LANG, 'en')
  const es = loadPanel('es-ES')
  assert.deepEqual(state(msg({ p: ['40', '15'] }), es).hint, ['Bola de juego', 0])
  assert.equal(es.t('set', { n: 2 }), 'SET 2')
})

test('names and colors: an empty name is the team color, a wrong color the default', () => {
  const s = state(msg({ n: ['', 'VIBORAS'], c: [2, 99] }))
  assert.deepEqual(
    s.teams.map((x) => x.name),
    ['ORANGE', 'VIBORAS'],
  )
  assert.equal(s.teams[0].color, '#ffa24c')
  assert.equal(s.teams[1].color, '#6aa8ff')
  // without c: green and blue, as on the watch
  const d = state(msg({ n: ['', ''], c: undefined }))
  assert.deepEqual(
    d.teams.map((x) => [x.name, x.color]),
    [
      ['GRÜN', '#5ee08a'],
      ['BLAU', '#6aa8ff'],
    ],
  )
})

test('names: the default name is the color in the language of the tablet, also before the first message', () => {
  const names = (lang) => state(msg({ n: ['', ''], c: [6, 2] }), loadPanel(lang)).teams.map((x) => x.name)
  assert.deepEqual(names('de'), ['TÜRKIS', 'ORANGE'])
  assert.deepEqual(names('en'), ['TURQUOISE', 'ORANGE'])
  assert.deepEqual(names('es'), ['TURQUESA', 'NARANJA'])
  assert.deepEqual(names('it'), ['TURCHESE', 'ARANCIONE'])
  assert.deepEqual(names('fr'), ['TURQUOISE', 'ORANGE'])
  const it = loadPanel('it')
  assert.deepEqual(plain(it.idleState()).teams.map((x) => x.name), ['VERDE', 'BLU'])
})

test('the page calls only what the app offers it (@JavascriptInterface in MainActivity)', () => {
  const page = pageSource()
  const app = readFileSync(new URL('../app/src/main/java/io/github/fattoni/padelpuntopanel/MainActivity.kt', import.meta.url), 'utf8')
  const offered = new Set([...app.matchAll(/@JavascriptInterface\s+fun (\w+)/g)].map((m) => m[1]))
  const called = new Set([...page.matchAll(/\bPanel\.(\w+)\(/g)].map((m) => m[1]))
  assert.ok(called.has('askPermission'), 'the page has the permission button')
  for (const fn of called) assert.ok(offered.has(fn), `Panel.${fn} is missing in MainActivity`)
  // and the app calls only functions the page has
  const pageFns = new Set([...page.matchAll(/^function (\w+)/gm)].map((m) => m[1]))
  for (const m of app.matchAll(/(?:run|call)\("(\w+)"/g)) assert.ok(pageFns.has(m[1]), `${m[1]} is missing on the page`)
})

test('hints of the watch: deuce, star point count, golden point, tiebreak; unknown keys show nothing', () => {
  const hint = (h, more) => state(msg({ p: ['40', '40'], h, ...more })).hint
  assert.deepEqual(hint({ k: 'deuce' }), ['Einstand', -1])
  assert.deepEqual(hint({ k: 'deuceN', n: 2 }), ['Einstand 2/3', -1])
  assert.deepEqual(hint({ k: 'golden' }), ['Golden Point', -1])
  assert.deepEqual(hint({ k: 'star' }), ['Star Point', -1])
  assert.deepEqual(hint({ k: 'tb' }, { p: ['3', '2'], g: [6, 6] }), ['Tiebreak', -1])
  assert.deepEqual(hint({ k: 'mtb' }, { p: ['3', '2'] }), ['Match-Tiebreak', -1])
  assert.deepEqual(hint({ k: 'home' }), ['', -1], 'not any text of the page')
  assert.equal(state(msg({ p: ['15', '0'] })).hint, null)
})

test('game, set and match ball', () => {
  const hint = (over) => state(msg(over)).hint
  assert.deepEqual(hint({ p: ['40', '30'] }), ['Spielball', 0])
  assert.deepEqual(hint({ p: ['40', 'AD'] }), ['Spielball', 1])
  assert.deepEqual(hint({ p: ['40', '15'], g: [5, 4] }), ['Satzball', 0])
  assert.deepEqual(hint({ p: ['40', '15'], g: [5, 5] }), ['Spielball', 0], '6:5 is not the set')
  assert.deepEqual(hint({ p: ['15', '40'], g: [5, 6] }), ['Satzball', 1], '7:5')
  assert.deepEqual(hint({ p: ['40', '0'], g: [3, 2], r: { m: 'adv', b: 3, gs: 4, d: 'set' } }), ['Satzball', 0])
  assert.deepEqual(hint({ p: ['40', '0'], g: [5, 2], s: [{ g: [6, 3] }] }), ['Matchball', 0])
  assert.deepEqual(hint({ p: ['0', '40'], g: [2, 5], s: [{ g: [6, 3] }] }), ['Satzball', 1])
  assert.deepEqual(hint({ p: ['40', '0'], g: [5, 2], r: { m: 'adv', b: 1, gs: 6, d: 'set' } }), ['Matchball', 0])
  // tiebreak: to 7 with a lead of two; "Tiebreak" stays until a ball comes
  const tb = { g: [6, 6], h: { k: 'tb' } }
  assert.deepEqual(hint({ ...tb, p: ['6', '5'] }), ['Satzball', 0])
  assert.deepEqual(hint({ ...tb, p: ['6', '6'] }), ['Tiebreak', -1])
  assert.deepEqual(hint({ ...tb, p: ['7', '8'] }), ['Satzball', 1])
  // match tiebreak: to 10, or to 7 with 'mtb7'
  const mtb = { h: { k: 'mtb' }, s: [{ g: [6, 4] }, { g: [3, 6] }] }
  assert.deepEqual(hint({ ...mtb, p: ['9', '7'], r: { m: 'adv', b: 3, gs: 6, d: 'mtb' } }), ['Matchball', 0])
  assert.deepEqual(hint({ ...mtb, p: ['6', '4'], r: { m: 'adv', b: 3, gs: 6, d: 'mtb' } }), ['Match-Tiebreak', -1])
  assert.deepEqual(hint({ ...mtb, p: ['6', '4'], r: { m: 'adv', b: 3, gs: 6, d: 'mtb7' } }), ['Matchball', 0])
})

test('change of ends, end, leave and the won match', () => {
  assert.deepEqual(state(msg({ e: 'switch', g: [1, 0] })).hint, ['Seitenwechsel', -1])
  assert.deepEqual(state(msg({ e: 'game', w: 0, sw: 1, g: [1, 0] })).hint, ['Seitenwechsel', -1])
  const game = state(msg({ e: 'game', w: 1, g: [0, 1] }))
  assert.equal(game.win, 1)
  assert.equal(game.winWord, 'SPIEL')
  assert.equal(state(msg({ e: 'set', w: 0, s: [{ g: [6, 4] }] })).winWord, 'SATZ')
  assert.equal(state(msg({ p: ['15', '0'] })).win, null)

  const end = state(msg({ e: 'end', p: ['30', '15'], g: [2, 1] }))
  assert.deepEqual(end.hint, ['Match beendet', -1])
  assert.equal(end.over, true)
  assert.equal(end.won, false)
  assert.deepEqual(end.points, ['30', '15'], 'the points stay')
  assert.deepEqual(state(msg({ e: 'leave', p: ['30', '15'] })).hint, ['Unterbrochen', -1])

  const sets = [{ g: [6, 4] }, { g: [6, 7], t: [5, 7] }, { t: [10, 8], m: 1 }]
  const won = state(msg({ e: 'match', w: 0, p: ['', ''], s: sets }))
  assert.deepEqual(won.hint, ['Sieg', 0])
  assert.equal(won.winWord, 'SIEG')
  assert.equal(won.over && won.won, true)
  assert.deepEqual(won.sets, [[6, 4], [6, 7], [10, 8]], 'a match tiebreak as its points')
  assert.equal(won.set, 3)
  // a later sync of the finished match has no w, the winner stays in the hint
  assert.deepEqual(state(msg({ e: 'sync', p: ['', ''], s: sets })).hint, ['Sieg', 0])
  const draw = state(msg({ e: 'match', w: -1, p: ['', ''], s: [] }))
  assert.equal(draw.winWord, 'UNENTSCHIEDEN')
  assert.deepEqual(draw.hint, ['Unentschieden', -1])
})

test('designs: nothing the WebView of Android 8 and 9 does not know (#0017)', () => {
  for (const file of readdirSync(DESIGNS).filter((f) => /\.(js|html|css)$/.test(f))) {
    const src = readFileSync(new URL(file, DESIGNS), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
    for (const [what, re] of [
      ['inset', /\binset:/],
      ['min(), max() or clamp() in CSS', /:\s*(min|max|clamp)\(/],
      ['gap (grid-gap in a grid, margins in a flex box)', /(?<!grid-)(?<!column-)\bgap:|(?<!grid-)column-gap:/],
      ['a color stop with two positions', /var\(--[a-z]+\) 0 calc/],
      ['?. or ??', /\?\.[a-z(\[]|\?\?/],
    ])
      assert.ok(!re.test(src), `${file}: ${what}`)
  }
})

test('a newer message format asks for an update of Panel, the known one does not (#0017)', () => {
  const src = pageSource()
  assert.match(src, /getElementById\('ppUpdate'\)\.textContent = m\.v > PROTOCOL \? t\('update'\) : ''/)
  assert.match(src, /const PROTOCOL = 1\n/)
})

test('Android asks for the scan permission only when pairing (#0017)', () => {
  const kt = readFileSync(
    new URL('../app/src/main/java/io/github/fattoni/padelpuntopanel/MainActivity.kt', import.meta.url), 'utf8')
  const must = /val must = arrayOf\(([^)]*)\)/.exec(kt)[1]
  assert.ok(must.includes('BLUETOOTH_ADVERTISE') && must.includes('BLUETOOTH_CONNECT') && !must.includes('SCAN'))
  assert.deepEqual([...kt.matchAll(/requestPermissions\((\w+), (\w+)\)/g)].map((m) => m[1] + ' ' + m[2]),
    ['must ASK_START', 'scan ASK_PAIR', 'must ASK_START'])
})

test('match clock: goes on after a design change, takes less time from the watch after a break', () => {
  const p = loadPanel('en')
  const el = { style: {}, classList: { add() {}, remove() {}, toggle() {} } }
  p.document.getElementById = () => el
  p.document.body = el
  let now = 1e12
  p.clock = () => now
  vm.runInContext('Date.now = () => clock()', p)
  let time = ''
  p.render = (s) => (time = s.time)
  const send = (over) => p.setScore(JSON.stringify(msg(over)))
  const clock = () => vm.runInContext('nowTime()', p)
  send({ t: 600 })
  const at600 = time
  now += 120000
  const later = clock()
  assert.notEqual(later, at600)
  send({ t: 600 }) // the app sends the same message again: the clock goes on
  assert.equal(time, later)
  send({ t: 718 }) // 2 s late: no jump back
  assert.equal(time, later)
  now += 3600000
  send({ e: 'sync', t: 720 }) // an hour away, not counted by the watch
  assert.equal(time, later)
})

test('start screen: only the one next step, a big button only where a tap helps', () => {
  const step = (allowed, on, p, running = false) => plain(de.homeStep(allowed, on, { watch: '', connected: false, ...p }, running))
  const x = de.TEXTS.de
  assert.deepEqual([step(false, true).title, step(false, true).button], [x.permTitle, x.permAsk])
  assert.deepEqual([step(true, false, { watch: 'Bip 6' }).title, step(true, false).button], [x.btTitle, ''])
  assert.deepEqual([step(true, true).title, step(true, true).button], [x.pair, x.pair])
  // the watch connects only during a match: paired is enough to start one
  const ready = step(true, true, { watch: 'Bip 6' })
  assert.deepEqual([ready.title, ready.status, ready.button], [x.start, 'Bip 6 gekoppelt', ''])
  const running = step(true, true, { watch: 'Bip 6', connected: true }, true)
  assert.deepEqual([running.title, running.status, running.button], [x.running, 'Bip 6 verbunden', x.toScore])
})

test('the app may call before the page is built: nothing breaks, the state is kept', () => {
  const page = loadPanel('de')
  assert.doesNotThrow(() => {
    page.setPinned(true)
    page.setBluetooth(false)
    page.setPermission(true)
    page.setPanel({ code: '4711', watch: '', connected: false, pairLeft: 0, check: 0, checking: false })
  })
})

test('start screen: every design has its picture', () => {
  const page = pageSource()
  const files = [...page.matchAll(/file: '(\w+)\.html'/g)].map((m) => m[1])
  assert.ok(files.length >= 2)
  // and the start page of the app knows them all, else the choice is lost at the next start
  const index = readFileSync(new URL('../index.html', DESIGNS), 'utf8')
  for (const f of files) assert.ok(index.includes(`'${f}.html'`), `index.html: ${f}`)
  assert.ok(index.includes(`let design = '${files[0]}.html'`), 'the first design is the standard')
  const pictures = readdirSync(new URL('previews/', DESIGNS))
  for (const f of files) assert.ok(pictures.includes(f + '.png'), f)
})

test('LED designs: a won game is announced first, then the change of ends, then nothing covers the time', () => {
  const x = de.TEXTS.de
  const word = (m, announce) => plain(de.midWord(de.toState({ v: 1, p: ['0', '0'], g: [1, 0], s: [], sv: 1, h: null, ...m }), announce))
  const game = { e: 'game', w: 0 }
  assert.deepEqual(word({ ...game, sw: 1 }, true), [x.winGame, 0])
  assert.deepEqual(word({ ...game, sw: 1 }, false), [x.switch, -1])
  assert.deepEqual(word(game, false), ['', -1])
  assert.deepEqual(word({ e: 'match', w: 0, p: ['', ''], s: [{ g: [6, 4] }] }, false), [x.won, 0], 'the winner stays')
})

test('the next point ends an announcement that is still running, so it never covers the new score', () => {
  const page = loadPanel('de')
  const gone = []
  let running = true
  page.document.querySelectorAll = (q) => {
    assert.equal(q, '.go, .win, .flash')
    return [{ classList: { remove: (...c) => ((running = false), gone.push(...c)) } }]
  }
  page.render = () => assert.equal(running, false, 'stopped before the new score is drawn')
  page.draw({})
  assert.deepEqual(gone, ['go', 'win', 'flash'])
})

test('every design loads the shared scripts in the same order, and the styles of the start screen last', () => {
  for (const file of readdirSync(DESIGNS).filter((f) => f.endsWith('.html'))) {
    const src = readFileSync(new URL(file, DESIGNS), 'utf8')
    const scripts = [...src.matchAll(/<script src="([\w.]+)">/g)].map((m) => m[1])
    assert.deepEqual(scripts.slice(0, SCRIPTS.length), SCRIPTS, file)
    assert.ok(src.indexOf('href="home.css"') > src.indexOf('</style>'), file)
  }
})

test('the demo of the website shares no const or let with the page, else it would not start', () => {
  const names = (f) => [...readFileSync(new URL(f, DESIGNS), 'utf8').matchAll(/^(?:const|let) (\w+)/gm)].map((m) => m[1])
  const page = [...SCRIPTS, 'led.js'].flatMap(names)
  assert.deepEqual(names('demo.js').filter((n) => page.includes(n)), [])
})

// While anything on the page moves, the tablet draws the whole screen 60 times a second (measured on the
// Galaxy Tab A7: about 115 % CPU instead of 7 %). So what runs through the whole match only fades or
// moves (no shadows or sizes) and rests most of the time, or goes in a few steps.
test('animations that never end rest in between or go in steps, and stand still behind the start screen', () => {
  let found = 0
  for (const file of ['arena.html', 'court.html', 'band.html', 'board.html', 'duel.html', 'common.css']) {
    const src = readFileSync(new URL(file, DESIGNS), 'utf8')
    for (const [, name, rest] of src.matchAll(/animation: (\w+) ([^;]*infinite)/g)) {
      found++
      const frames = src.slice(src.indexOf('@keyframes ' + name)).split('\n')[0]
      assert.ok(!/box-shadow|width|height|filter/.test(frames), `${file}: ${name}`)
      assert.ok(/steps\(/.test(rest) || /(\d+)%, 100%/.exec(frames)?.[1] <= 40, `${file}: ${name} never rests`)
    }
  }
  assert.equal(found, 3)
  assert.match(readFileSync(new URL('common.css', DESIGNS), 'utf8'), /\.pp-home .*animation-play-state: paused !important/)
})
