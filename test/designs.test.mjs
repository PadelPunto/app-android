// Opens every design in a real browser, as the WebView of the tablet shows it: plays whole matches and
// checks after each point that the page shows exactly this score, that no text is cut off or lies over
// another one, and that a design leaves the tablet alone while nothing happens.
// Needs Chromium ($CHROMIUM names another browser); skipped without one, except with PP_NEED_BROWSER=1.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasBrowser, openBrowser, wait } from '../tools/browser.mjs'

const skip = hasBrowser() ? false : 'no browser found, set CHROMIUM'
const ALL = ['board', 'band', 'duel', 'arena', 'court']
// Galaxy Tab A7, a phone held sideways, an old tablet in 4:3
const SIZES = [[1334, 800], [915, 412], [1024, 768]]
const LANGS = ['de', 'en', 'es', 'fr', 'it']
const NAMES = [['SMASHERS', 'VIBORAS'], ['WWWWWWWW', 'MMMMMMMM'], ['', '']]

// Frames a second a design may draw on average while the score stands: a ball that hops once and rests
// stays below, one that never rests is at 60. Behind the start screen nothing of it may move.
const MEASURE_MS = 4600 // one round of the longest animation (Studio)
const MAX_FPS = 35
const MAX_FPS_HOME = 3

test('a browser is there when the tests need one', () => {
  if (skip && process.env.PP_NEED_BROWSER === '1') assert.fail(skip)
})

// The same numbers in every run, so a failure can be found again.
function random(seed) {
  let x = seed
  return () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648
}

// The messages of a whole match (best of 3, advantage, tiebreak at 6:6), as the watch sends them; with
// decider 'mtb' a match tiebreak to 10 takes the place of the third set. It counts for itself, so a
// mistake in the page cannot hide in the test.
function* match(id, names, next, decider) {
  const m = { v: 1, id, e: 'sync', w: null, n: names, c: [id % 8, (id + 3) % 8], p: ['0', '0'], g: [0, 0], s: [], sv: id % 2, h: null, t: 0,
    r: { m: 'adv', b: 3, gs: 6, d: decider }, k: 'a1b2c3d4' }
  yield structuredClone(m)
  let points = [0, 0]
  let first = m.sv // serves first in the running tiebreak
  for (;;) {
    const w = next() < 0.5 ? 0 : 1
    const mtb = decider === 'mtb' && m.s.length === 2
    const tb = mtb || (m.g[0] === 6 && m.g[1] === 6)
    points[w]++
    Object.assign(m, { e: 'point', w: null, h: null, t: m.t + 25 })
    delete m.sw
    if (points[w] >= (mtb ? 10 : tb ? 7 : 4) && points[w] - points[1 - w] >= 2) {
      const score = points
      points = [0, 0]
      if (!mtb) m.g[w]++
      m.sv = 1 - (tb ? first : m.sv)
      first = m.sv
      Object.assign(m, { e: 'game', w })
      if ((m.g[0] + m.g[1]) % 2) m.sw = 1
      if (tb || (m.g[w] >= 6 && m.g[w] - m.g[1 - w] >= 2)) {
        m.s.push(mtb ? { t: score, m: 1 } : tb ? { g: m.g, t: score } : { g: m.g })
        m.e = m.s.filter((s) => (s.m ? s.t : s.g)[w] > (s.m ? s.t : s.g)[1 - w]).length === 2 ? 'match' : 'set'
        m.g = [0, 0]
      }
    } else if (tb) {
      if ((points[0] + points[1]) % 2) m.sv = 1 - m.sv
      if ((points[0] + points[1]) % 6 === 0) m.e = 'switch'
    }
    const [a, b] = points
    if (m.e === 'match') m.p = ['', '']
    else if (decider === 'mtb' && m.s.length === 2) Object.assign(m, { p: [String(a), String(b)], h: { k: 'mtb' } })
    else if (m.g[0] === 6 && m.g[1] === 6) Object.assign(m, { p: [String(a), String(b)], h: { k: 'tb' } })
    else if (a >= 3 && b >= 3) {
      m.p = a === b ? ['40', '40'] : a > b ? ['AD', '40'] : ['40', 'AD']
      if (a === b) m.h = { k: 'deuce' }
    } else m.p = points.map((n) => ['0', '15', '30', '40'][n])
    yield structuredClone(m)
    if (m.e === 'match') return
  }
}

// Runs in the page: sends the messages one after the other and returns what looks wrong.
async function play(messages) {
  const wrong = []
  const all = (css) => [...document.querySelectorAll(css)]
  const text = (css) => all(css).map((el) => el.textContent)
  const visible = (el) => getComputedStyle(el).visibility !== 'hidden' && el.textContent.trim() && el.getClientRects().length
  // where the letters are, without the empty room above and below them
  const letters = (el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    const r = range.getBoundingClientRect()
    return { left: r.left, right: r.right, top: r.top + r.height * 0.22, bottom: r.bottom - r.height * 0.22 }
  }
  for (const m of messages) {
    setScore(JSON.stringify(m))
    await Promise.resolve() // settle() fits the names
    document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime !== Infinity && a.finish())

    const won = m.p[0] === ''
    const sets = m.s.map((s) => (s.m ? s.t : s.g)) // a match tiebreak shows its points
    const setsWon = [0, 1].map((i) => String(sets.filter((g) => g[i] > g[1 - i]).length))
    const duel = document.getElementById('duel')
    const court = document.getElementById('g0')
    const report = (what, is, wanted) => {
      if (JSON.stringify(is) !== JSON.stringify(wanted)) wrong.push(`${what}: ${JSON.stringify(is)} instead of ${JSON.stringify(wanted)} at ${JSON.stringify(m)}`)
    }
    // Pista shows the sets won in the middle after the match, the others in place of the points
    report('points', text('.points'), won ? (court ? ['', ''] : setsWon) : m.p)
    if (!won) report('games', duel ? [duel.children[0].textContent, duel.children[2].textContent] : court ? text('#g0, #g1') : text('.row .games'), m.g.map(String))
    else if (court) report('sets won', text('#g0, #g1'), setsWon)
    const past = document.getElementById('past')
    if (past) report('sets', past.textContent.match(/\d+:\d+/g) || [], sets.map((g) => g.join(':')))
    else report('sets', [0, 1].map((i) => text(`#r${i} .sets span, #r${i} .set span`)), [0, 1].map((i) => sets.map((g) => String(g[i]))))
    report('serve', all('.serving').map((el) => el.id.slice(1)), won ? [] : [String(m.sv)])
    if (m.n[0]) report('names', text('.name'), m.n)

    const parts = all('.name, .points, .row .games, .sets, .set, #duel, #past, .now, #mid, #time').filter(visible)
    const boxes = parts.map(letters)
    parts.forEach((el, i) => {
      const a = boxes[i]
      const label = `"${el.textContent}" (${el.className || el.id})`
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'hidden') wrong.push(`${label} is cut off`)
      if (a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) wrong.push(`${label} leaves the screen`)
      parts.slice(i + 1).forEach((other, k) => {
        const b = boxes[i + 1 + k]
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1)
          wrong.push(`${label} lies over "${other.textContent}" (${other.className || other.id}) at ${JSON.stringify(m)}`)
      })
    })
    if (wrong.length > 5) break
  }
  return wrong
}

// How many frames a second the browser draws while nothing happens.
async function framesPerSecond(page, ms) {
  let frames = 0
  const ended = new Promise((done) => {
    const f = (d) => {
      if (d.method === 'Tracing.dataCollected') frames += d.params.value.filter((e) => e.name === 'DrawFrame').length
      if (d.method === 'Tracing.tracingComplete') page.listeners.delete(f), done()
    }
    page.listeners.add(f)
  })
  await page.cdp('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-devtools.timeline.frame', 'devtools.timeline.frame'] } })
  await wait(ms)
  await page.cdp('Tracing.end')
  await ended
  return (frames * 1000) / ms
}

test('designs in a browser', { skip, concurrency: true }, async (t) => {
  await Promise.all(ALL.map((name, nr) => t.test(name, async (t) => {
    const page = await openBrowser(...SIZES[0])
    t.after(page.close)
    await page.design(name, 'en')
    const [start] = match(1, NAMES[0], random(1), 'set')
    const seen = new Set()

    await t.test('rests while nothing happens', async () => {
      await page.score(start)
      await wait(1000)
      const live = await framesPerSecond(page, MEASURE_MS)
      await page.run('goHome()')
      await wait(1000)
      const home = await framesPerSecond(page, 2000)
      t.diagnostic(`${name}: ${live.toFixed(1)} frames/s, ${home.toFixed(1)} behind the start screen`)
      assert.ok(live > 0.5, 'nothing was measured: the clock alone draws once a second')
      assert.ok(live <= MAX_FPS, `${live.toFixed(1)} frames/s`)
      assert.ok(home <= MAX_FPS_HOME, `${home.toFixed(1)} frames/s behind the start screen`)
    })

    for (const [i, size] of SIZES.entries()) {
      await t.test(`whole matches at ${size.join('×')}`, async () => {
        await page.resize(...size)
        for (const [k, names] of NAMES.entries()) {
          const id = 10 + nr * 9 + i * 3 + k
          const lang = LANGS[(i + k) % LANGS.length]
          await page.design(name, lang)
          // the first match from here on that goes over three sets: the fullest scoreboard
          let messages = []
          for (let seed = id; !messages.length || messages.at(-1).s.length < 3; seed++)
            messages = [...match(id, names, random(seed), k % 2 ? 'mtb' : 'set')]
          for (const m of messages) seen.add(m.e).add(m.h && m.h.k).add(m.s.length)
          const wrong = await page.run(`(${play})(${JSON.stringify(messages)})`)
          assert.deepEqual(wrong, [], `${name}, ${lang}, match ${id}`)
        }
      })
    }
    // the random matches must reach the rare moments, otherwise they prove little
    for (const x of ['game', 'set', 'match', 'switch', 'deuce', 'tb', 'mtb', 3]) assert.ok(seen.has(x), `no ${x} in the matches`)
    assert.deepEqual(page.errors, [])
  })))
})
