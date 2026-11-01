// Shared by the designs (arena.html, court.html): turns what the watch sends (PROTOCOL.md) into
// the state the page draws with render(state, prev), keeps the match time running, and adds the
// controls: the tablet code in a corner, and on a tap a bar with "Uhr koppeln" and the design
// choice. MainActivity calls setScore(text), setStatus(text) and setPanel(p).
// With ?demo in the address (in a browser) the page plays demo.js instead.
//
// The state for render():
//   teams: [{ name, color }], points: ['15', '0'], games: [4, 3], sets: [[6, 4], ...] (finished,
//   a match tiebreak as its points), set: number of the running set, serve: 0 | 1,
//   hint: [text, team (-1 = none)] or null, win: team that just won a game, set or match
//   (-1 draw) or null, winWord: 'SPIEL' | 'SATZ' | 'SIEG', over: the match is over, time: '52:10'
const DESIGNS = [
  { file: 'arena.html', name: 'Arena' },
  { file: 'court.html', name: 'Court' },
]
// Team colors in the order of Padel Punto (field c): green, blue, orange, pink, purple, red, cyan, white
const COLORS = ['#5ee08a', '#6aa8ff', '#ffa24c', '#ff6fae', '#b48cff', '#ff5a5f', '#4fd8e0', '#e8ecef']
const HINTS = { deuce: 'Einstand', golden: 'Golden Point', star: 'Star Point', tb: 'Tiebreak', mtb: 'Match-Tiebreak' }
const WIN_WORD = { game: 'SPIEL', set: 'SATZ', match: 'SIEG' }
const CONTROLS_MS = 8000
const DEMO = /[?&]demo/.test(location.search)

let shown = null // last state drawn
let startedAt = null // match start for the running time (ms), null before a match
let endedAt = null
let matchId = null
let panel = { code: '', pairLeft: 0, watch: '', connected: false }

function timeText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + sec : m + ':' + sec
}

function nowTime() {
  if (startedAt === null) return '0:00'
  return timeText((endedAt || Date.now()) - startedAt)
}

// Before the first message: an empty scoreboard with the default names.
function idleState() {
  return {
    teams: [0, 1].map((i) => ({ name: 'TEAM ' + (i + 1), color: COLORS[i] })),
    points: ['0', '0'],
    games: [0, 0],
    sets: [],
    set: 1,
    serve: 0,
    hint: null,
    win: null,
    winWord: '',
    over: false,
    time: '0:00',
  }
}

// Game ball: one team needs one more point to win the game (not in a tiebreak).
function gameBall(p) {
  for (const i of [0, 1]) {
    const o = p[1 - i]
    if (p[i] === 'AD' || (p[i] === '40' && ['0', '15', '30'].includes(o))) return i
  }
  return -1
}

function toState(m) {
  const teams = [0, 1].map((i) => ({
    name: (m.n && m.n[i]) || 'TEAM ' + (i + 1),
    color: COLORS[(m.c && m.c[i]) || 0] || COLORS[i],
  }))
  const over = m.p[0] === ''
  const sets = (m.s || []).map((s) => (s.m ? s.t : s.g))
  let hint = null
  if (m.h) hint = [m.h.k === 'deuceN' ? 'Einstand ' + m.h.n + '/3' : HINTS[m.h.k] || '', -1]
  else if (!over) {
    const t = gameBall(m.p)
    if (t >= 0) hint = ['Spielball', t]
  }
  if (m.e === 'switch') hint = ['Seitenwechsel', -1]
  // After the match the winner stays as the hint (also after a later sync, which has no w).
  if (over) {
    const won = [0, 0]
    sets.forEach((g) => won[g[0] > g[1] ? 0 : 1]++)
    hint = won[0] === won[1] ? ['Unentschieden', -1] : ['Sieg', won[0] > won[1] ? 0 : 1]
  }
  const win = WIN_WORD[m.e] && m.w !== null && m.w !== undefined ? m.w : null
  return {
    teams,
    points: over ? ['', ''] : m.p,
    games: m.g,
    sets,
    set: over ? sets.length : sets.length + 1,
    serve: m.sv,
    hint,
    win,
    winWord: m.w === -1 ? 'UNENTSCHIEDEN' : WIN_WORD[m.e] || '',
    over,
    time: '',
  }
}

// ---- called by MainActivity ----

function setScore(text) {
  let m
  try {
    m = JSON.parse(text)
  } catch (e) {
    return
  }
  if (!m || !m.v || !Array.isArray(m.p)) return
  if (m.id !== matchId) {
    matchId = m.id
    shown = null
  }
  // The watch sends the duration; from there the tablet counts on by itself. After a design change
  // the app sends the last message again, so the start kept for this match wins if earlier.
  startedAt = Date.now() - (m.t || 0) * 1000
  try {
    const kept = JSON.parse(sessionStorage.getItem('start') || 'null')
    if (kept && kept.id === m.id && kept.at < startedAt) startedAt = kept.at
    sessionStorage.setItem('start', JSON.stringify({ id: m.id, at: startedAt }))
  } catch (e) {}
  endedAt = m.e === 'match' || m.p[0] === '' ? Date.now() : null
  const s = toState(m)
  s.time = nowTime()
  draw(s)
}

function setStatus(text) {
  const el = document.getElementById('ppStatus')
  if (el) el.textContent = text
}

function setPanel(p) {
  panel = p
  const name = 'PPP-' + p.code
  document.getElementById('ppCode').textContent = name
  document.getElementById('ppPairCode').textContent = name
  document.getElementById('ppWatch').textContent = p.watch
    ? p.watch + (p.connected ? ' verbunden' : ' nicht verbunden')
    : 'Keine Uhr gekoppelt'
  document.getElementById('ppDot').className = p.connected ? 'on' : ''
  document.getElementById('ppPairLeft').textContent = 'noch ' + p.pairLeft + ' s'
  document.getElementById('ppPair').classList.toggle('on', p.pairLeft > 0)
  document.body.classList.toggle('pp-live', !!p.connected)
}

// ---- drawing ----

function draw(s) {
  const prev = shown
  shown = s
  render(s, prev)
}

setInterval(() => {
  if (DEMO || !window.renderTime) return
  renderTime(nowTime())
}, 1000)

// Sets the text of el and plays the bump animation when it changed.
function bump(el, text) {
  text = String(text)
  if (el.textContent === text) return
  el.textContent = text
  el.classList.remove('bump')
  void el.offsetWidth
  el.classList.add('bump')
}

// Plays the CSS animation class cls on el again from the start.
function replay(el, cls) {
  el.classList.remove(cls)
  void el.offsetWidth
  el.classList.add(cls)
}

// ---- controls ----

const CSS = `
  #ppCorner { position: fixed; left: 1.4vw; bottom: 1.2vh; z-index: 8; display: flex; align-items: center; gap: .8vw;
    font: 600 2.4vh Barlow; letter-spacing: .2em; color: var(--muted); opacity: .6; }
  #ppDot { width: 1.2vh; height: 1.2vh; border-radius: 50%; background: var(--muted); }
  #ppDot.on { background: var(--lime); }
  #ppBar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center; gap: 2vw;
    padding: 2vh 2.5vw; background: rgba(11, 13, 15, .94); transform: translateY(110%); transition: transform .3s; }
  #ppBar.on { transform: none; }
  #ppBar .info { flex: 1; font: 600 3vh Barlow; letter-spacing: .08em; color: var(--muted); }
  #ppBar .info b { color: var(--white); font-weight: 800; margin-right: 1.5vw; }
  #ppBar button, #ppPair button { font: 800 3.6vh Barlow; letter-spacing: .08em; border: 0; border-radius: 99px;
    padding: 1.4vh 2.6vw; background: var(--tile); color: var(--white); }
  #ppBar button.main { background: var(--lime); color: var(--ink); }
  #ppPair { position: fixed; inset: 0; z-index: 10; display: none; flex-direction: column; align-items: center;
    justify-content: center; gap: 3vh; background: rgba(11, 13, 15, .97); text-align: center; }
  #ppPair.on { display: flex; }
  #ppPair .label2 { font: 600 4vh Barlow; letter-spacing: .3em; color: var(--muted); }
  #ppPairCode { font: 900 24vh/1 Barlow; color: var(--lime); letter-spacing: .04em; }
  #ppPair .how { font: 600 4.4vh Barlow; }
  #ppPairLeft { font: 600 3.6vh Barlow; color: var(--muted); }
`

function controls() {
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.appendChild(style)
  const here = location.pathname.split('/').pop()
  const next = DESIGNS[(DESIGNS.findIndex((d) => d.file === here) + 1) % DESIGNS.length]
  const wrap = document.createElement('div')
  wrap.innerHTML = `
    <div id="ppCorner"><span id="ppDot"></span><span id="ppCode"></span></div>
    <div id="ppBar">
      <div class="info"><b id="ppWatch"></b><span id="ppStatus"></span></div>
      <button id="ppDesign">Design: ${next.name}</button>
      <button class="main" id="ppPairBtn">Uhr koppeln</button>
    </div>
    <div id="ppPair">
      <div class="label2">UHR KOPPELN</div>
      <div id="ppPairCode"></div>
      <div class="how">Auf der Uhr in Padel Punto den Ball antippen, dann „Koppeln“</div>
      <div id="ppPairLeft"></div>
      <button id="ppPairAgain">Neu starten</button>
    </div>`
  document.body.appendChild(wrap)

  const bar = document.getElementById('ppBar')
  let hide = null
  const showBar = () => {
    bar.classList.add('on')
    clearTimeout(hide)
    hide = setTimeout(() => bar.classList.remove('on'), CONTROLS_MS)
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#ppBar, #ppPair')) return
    if (bar.classList.contains('on')) {
      bar.classList.remove('on')
      clearTimeout(hide)
    } else showBar()
  })
  const pair = (e) => {
    e.stopPropagation()
    bar.classList.remove('on')
    if (window.Panel) Panel.startPairing()
  }
  document.getElementById('ppPairBtn').addEventListener('click', pair)
  document.getElementById('ppPairAgain').addEventListener('click', pair)
  document.getElementById('ppDesign').addEventListener('click', () => {
    try {
      localStorage.setItem('design', next.file)
    } catch (e) {}
    location.replace(next.file)
  })
}

if (DEMO) {
  const s = document.createElement('script')
  s.src = 'demo.js'
  document.head.appendChild(s)
} else {
  window.addEventListener('DOMContentLoaded', () => {
    controls()
    draw(idleState())
  })
}
