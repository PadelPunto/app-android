// Protocol: PROTOCOL.md in github.com/PadelPunto/protocol.
// Shared by the designs (arena.html, court.html): turns what the watch sends (PROTOCOL.md) into
// the state the page draws with render(state, prev), keeps the match time running, and adds the
// start screen (until the first score arrives) and the controls: the tablet code in a corner, and
// on a tap a bar with "Uhr koppeln" and the design choice. MainActivity calls setScore(text), setStatus(text) and setPanel(p).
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
// After the match the result stays this long, then the start screen comes back.
const HOME_AFTER_MS = 3 * 60 * 1000
// The watch reconnects by itself after short drops; only when it stays away this long (app closed
// on the watch, watch off or out of range) the running match counts as cut off.
const LOST_MS = 15000
const DEMO = /[?&]demo/.test(location.search)

let shown = null // last state drawn
let startedAt = null // match start for the running time (ms), null before a match
let endedAt = null
let matchId = null
let homeTimer = null
let lostTimer = null
let panel = { code: '', pairLeft: 0, checking: false, check: 0, watch: '', connected: false }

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

// What the next point means for team i: 'Matchball', 'Satzball' or 'Spielball' with the team, or null if it does
// not win anything yet. Rules as in utils/score.js of Padel Punto: a set needs gs games and a lead
// of two, a tiebreak 7 points (a match tiebreak 10, or 7 with 'mtb7') and a lead of two.
function ballWord(m) {
  const r = m.r || {}
  const k = m.h && m.h.k
  let team = -1
  let set = false
  if (k === 'tb' || k === 'mtb') {
    const to = k === 'mtb' && r.d !== 'mtb7' ? 10 : 7
    for (const i of [0, 1]) {
      const a = Number(m.p[i]) + 1
      if (a >= to && a - Number(m.p[1 - i]) >= 2) team = i
    }
    set = team >= 0
  } else {
    team = gameBall(m.p)
    if (team < 0) return null
    const g = m.g[team] + 1
    set = !!r.gs && g >= r.gs && g - m.g[1 - team] >= 2
  }
  if (team < 0) return null
  if (!set) return ['Spielball', team]
  const sets = (m.s || []).filter((x) => (x.m ? x.t : x.g)[team] > (x.m ? x.t : x.g)[1 - team])
  const need = r.b === 1 ? 1 : 2
  return [sets.length + 1 >= need ? 'Matchball' : 'Satzball', team]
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
  // game, set or match ball; in a tiebreak it replaces "Tiebreak" when it comes
  if (!over && (!m.h || m.h.k === 'tb' || m.h.k === 'mtb')) hint = ballWord(m) || hint
  // the change of ends also comes with a won game or set (sw), whose event comes first
  if (m.e === 'switch' || m.sw) hint = ['Seitenwechsel', -1]
  if (m.e === 'end' && !over) hint = ['Match beendet', -1]
  if (m.e === 'leave') hint = ['Unterbrochen', -1]
  // After the match the winner stays as the hint (also after a later sync, which has no w).
  if (over) {
    const won = [0, 0]
    sets.forEach((g) => won[g[0] > g[1] ? 0 : 1]++)
    hint = won[0] === won[1] ? ['Unentschieden', -1] : ['Sieg', won[0] > won[1] ? 0 : 1]
  }
  const win = WIN_WORD[m.e] && m.w !== null && m.w !== undefined ? m.w : null
  // ended on the watch before anyone won: no serve, "ENDE", the points stay
  const finished = over || m.e === 'end'
  return {
    teams,
    points: over ? ['', ''] : m.p,
    games: m.g,
    sets,
    set: finished ? sets.length : sets.length + 1,
    serve: m.sv,
    hint,
    win,
    winWord: m.w === -1 ? 'UNENTSCHIEDEN' : WIN_WORD[m.e] || '',
    over: finished,
    won: over, // someone won (not just ended on the watch)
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
  // Only a whole message is shown; one with a broken field is dropped (the next one comes soon).
  const pair = (a) => Array.isArray(a) && a.length === 2
  if (!m || !m.v || !pair(m.p) || !pair(m.g) || !Array.isArray(m.s)) return
  if (!m.s.every((x) => x && (pair(x.g) || pair(x.t)))) return
  // A finished match that was put away (goHome) stays away, also when the app sends its last
  // message again after a design change. Undo on the watch (not over any more) brings it back.
  // stopped: the clock stands (won, ended on the watch, or left there for later)
  const over = m.e === 'match' || m.e === 'end' || m.e === 'leave' || m.p[0] === ''
  try {
    if (over && m.id && sessionStorage.getItem('closed') === String(m.id)) return
    sessionStorage.removeItem('closed')
  } catch (e) {}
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
  endedAt = over ? Date.now() : null
  clearTimeout(lostTimer)
  lostTimer = null
  const s = toState(m)
  s.time = nowTime()
  draw(s)
  document.body.classList.remove('pp-home')
  clearTimeout(homeTimer)
  homeTimer = over ? setTimeout(goHome, HOME_AFTER_MS) : null
}

// Back to the start screen: by itself a while after the match, or with "Startseite" in the bar.
// A finished match is put away for good; a running one comes back with the next point.
function goHome() {
  clearTimeout(homeTimer)
  homeTimer = null
  if (endedAt !== null && matchId) {
    try {
      sessionStorage.setItem('closed', String(matchId))
    } catch (e) {}
  }
  document.body.classList.add('pp-home')
  renderHome()
}

function setStatus(text) {
  const el = document.getElementById('ppStatus')
  if (el) el.textContent = text
}

function setPanel(p) {
  if (panel.connected && !p.connected) watchGone()
  if (p.connected) {
    clearTimeout(lostTimer)
    lostTimer = null
  }
  panel = p
  const name = 'PPP-' + p.code
  document.getElementById('ppCode').textContent = name
  // "Entkoppeln" only with a paired watch
  document.getElementById('ppForget').style.display = p.watch ? '' : 'none'
  document.getElementById('ppWatch').textContent = p.watch
    ? p.watch + (p.connected ? ' verbunden' : ' nicht verbunden')
    : 'Keine Uhr gekoppelt'
  document.getElementById('ppDot').className = p.connected ? 'on' : ''
  renderPair(p)
  document.body.classList.toggle('pp-live', !!p.connected)
  renderHome()
}

// The watch went away during a running match without its last message (e.g. the app was closed with
// the back button): after LOST_MS the clock stops at the moment it went away and the hint says so.
// The next message of the watch (it sends the whole state on reconnect) lets the match go on.
function watchGone() {
  if (startedAt === null || endedAt !== null || lostTimer) return
  const at = Date.now()
  lostTimer = setTimeout(() => {
    lostTimer = null
    if (endedAt !== null || !shown || shown.over) return
    endedAt = at
    draw(Object.assign({}, shown, { hint: ['Uhr getrennt', -1], win: null, time: nowTime() }))
    clearTimeout(homeTimer)
    homeTimer = setTimeout(goHome, HOME_AFTER_MS)
  }, LOST_MS)
}

// The pairing overlay: first a moment of looking for other tablets with the same code, then the
// code with the countdown, then the check number of the watch that wants to pair ("Passt"/"Nein").
function renderPair(p) {
  const el = document.getElementById('ppPair')
  const asking = p.check > 0
  el.classList.toggle('on', p.pairLeft > 0 || p.checking || asking)
  el.classList.toggle('ask', asking)
  el.classList.toggle('wait', !!p.checking)
  document.getElementById('ppPairLabel').textContent = asking ? 'ZEIGT DIE UHR DIESE ZAHL?' : 'UHR KOPPELN'
  document.getElementById('ppPairCode').textContent = asking ? String(p.check) : 'PPP-' + p.code
  document.getElementById('ppPairHow').textContent = asking
    ? 'Gleiche Zahl auf der Uhr? Dann „Passt“ – sonst „Nein“'
    : p.checking
      ? 'Einen Moment …'
      : 'Auf der Uhr in Padel Punto den Ball antippen, dann „Koppeln“'
  document.getElementById('ppPairLeft').textContent = p.checking || asking ? '' : 'noch ' + p.pairLeft + ' s'
}

// The start screen: three steps (pair, start a match, play); the current one is lit, the ones
// done get a tick. Step 1 has the pair button while no watch is paired.
function renderHome() {
  const step = !panel.watch ? 1 : !panel.connected ? 2 : 3
  const texts = {
    1: ['Uhr koppeln', !panel.watch ? 'Einmalig: Knopf tippen, dann auf der Uhr den Ball im Logo und „Koppeln“' : panel.watch + ' ist gekoppelt'],
    2: ['Match starten', 'Auf der Uhr in Padel Punto ein neues Match beginnen'],
    3: ['Spielen', step === 3 ? panel.watch + ' ist verbunden – gleich geht’s los' : 'Der Spielstand erscheint hier groß, Punkt für Punkt'],
  }
  for (const n of [1, 2, 3]) {
    const el = document.getElementById('ppStep' + n)
    el.className = 'step' + (n < step ? ' done' : n === step ? ' now' : '')
    el.querySelector('b').textContent = texts[n][0]
    el.querySelector('span').textContent = texts[n][1]
  }
  document.getElementById('ppHomePair').style.display = panel.watch ? 'none' : ''
  document.getElementById('ppHomeCode').textContent = panel.code ? 'PPP-' + panel.code : ''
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
  #ppCorner { position: fixed; left: 1.4vw; bottom: calc(1.2 * var(--u)); z-index: 8; display: flex; align-items: center; gap: .8vw;
    font: 600 calc(2.4 * var(--u)) Barlow; letter-spacing: .2em; color: var(--muted); opacity: .6; }
  #ppDot { width: calc(1.2 * var(--u)); height: calc(1.2 * var(--u)); border-radius: 50%; background: var(--muted); }
  #ppDot.on { background: var(--lime); }
  #ppBar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center; gap: 2vw;
    padding: calc(2 * var(--u)) 2.5vw; background: rgba(11, 13, 15, .94); transform: translateY(110%); transition: transform .3s; }
  #ppBar.on { transform: none; }
  #ppBar .info { flex: 1; font: 600 calc(3 * var(--u)) Barlow; letter-spacing: .08em; color: var(--muted); }
  #ppBar .info b { color: var(--white); font-weight: 800; margin-right: 1.5vw; }
  #ppBar button, #ppPair button { font: 800 calc(3.6 * var(--u)) Barlow; letter-spacing: .08em; border: 0; border-radius: 99px;
    padding: calc(1.4 * var(--u)) 2.6vw; background: var(--tile); color: var(--white); }
  #ppBar button.warn { background: #e5484d; color: var(--white); }
  #ppBar button.main, #ppPair button.main { background: var(--lime); color: var(--ink); }
  #ppPair { position: fixed; inset: 0; z-index: 10; display: none; flex-direction: column; align-items: center;
    justify-content: center; gap: calc(3 * var(--u)); background: rgba(11, 13, 15, .97); text-align: center; }
  #ppPair.on { display: flex; }
  #ppPair .label2 { font: 600 calc(4 * var(--u)) Barlow; letter-spacing: .3em; color: var(--muted); }
  #ppPairCode { font: 900 calc(24 * var(--u))/1 Barlow; color: var(--lime); letter-spacing: .04em; }
  #ppPair .how { font: 600 calc(4.4 * var(--u)) Barlow; }
  #ppPairLeft { font: 600 calc(3.6 * var(--u)) Barlow; color: var(--muted); }
  #ppPair .answer { display: none; gap: 3vw; }
  #ppPair.ask .answer { display: flex; }
  #ppPair .again { display: flex; gap: 3vw; }
  #ppPair.ask .again, #ppPair.ask #ppPairLeft, #ppPair.wait #ppPairAgain { display: none; }
  #ppPair .answer button { min-width: 22vw; }

  #ppHome { position: fixed; inset: 0; z-index: 7; display: none; grid-template-columns: 1fr 1fr;
    align-items: center; gap: 5vw; padding: 0 6vw;
    background:
      radial-gradient(ellipse 60% 70% at 100% 0%, #1b2a3f 0%, transparent 60%),
      radial-gradient(ellipse 55% 60% at 0% 100%, #24300f 0%, transparent 65%),
      var(--ink); }
  body.pp-home #ppHome { display: grid; }
  body.pp-home #ppCorner, body.pp-home #ppHomeBtn { display: none; }
  #ppHome .brand { display: flex; flex-direction: column; align-items: flex-start; }
  #ppHome .brand img { height: calc(26 * var(--u)); margin-bottom: calc(3 * var(--u)); animation: ppFloat 4s ease-in-out infinite; }
  @keyframes ppFloat { 50% { transform: translateY(calc(-1.2 * var(--u))) rotate(-2deg); } }
  #ppHome .wordmark { font-size: calc(9 * var(--u)); line-height: 1.05; white-space: normal; }
  #ppHome .tag { font: 600 calc(3.6 * var(--u)) Barlow; letter-spacing: .06em; color: var(--muted); margin-top: calc(2 * var(--u)); }
  #ppHomeCode { margin-top: calc(5 * var(--u)); font: 700 calc(3 * var(--u)) Barlow; letter-spacing: .3em; color: var(--muted);
    background: rgba(255,255,255,.05); border-radius: 99px; padding: calc(1 * var(--u)) 2vw; }
  #ppHome .steps { display: flex; flex-direction: column; gap: calc(2.4 * var(--u)); }
  .step { display: grid; grid-template-columns: calc(9 * var(--u)) 1fr; align-items: center; column-gap: 2vw; padding: calc(2.6 * var(--u)) 2vw;
    border-radius: calc(3 * var(--u)); background: rgba(255,255,255,.04); border: calc(.25 * var(--u)) solid rgba(255,255,255,.06);
    opacity: .45; transition: .4s; }
  .step em { grid-row: span 2; width: calc(9 * var(--u)); height: calc(9 * var(--u)); border-radius: 50%; display: grid; place-items: center;
    font: 900 calc(5 * var(--u)) Barlow; font-style: normal; background: var(--tile); color: var(--muted); }
  .step b { font: 800 calc(4.6 * var(--u))/1.1 Barlow; letter-spacing: .02em; }
  .step span { font: 600 calc(3 * var(--u))/1.25 Barlow; color: var(--muted); }
  .step.done { opacity: .8; }
  .step.done em { background: rgba(212,245,60,.15); color: var(--lime); font-size: 0; }
  .step.done em::after { content: '✓'; font-size: calc(5 * var(--u)); }
  .step.now { opacity: 1; background: rgba(212,245,60,.08); border-color: rgba(212,245,60,.55);
    box-shadow: 0 0 calc(6 * var(--u)) rgba(212,245,60,.12); }
  .step.now em { background: var(--lime); color: var(--ink); animation: ppPulse 2s ease-in-out infinite; }
  @keyframes ppPulse { 50% { box-shadow: 0 0 0 calc(1.4 * var(--u)) rgba(212,245,60,.18); } }
  #ppHomePair { align-self: flex-start; margin: calc(-0.6 * var(--u)) 0 0 calc(11 * var(--u)); font: 800 calc(4 * var(--u)) Barlow; letter-spacing: .06em;
    border: 0; border-radius: 99px; padding: calc(1.6 * var(--u)) 3.4vw; background: var(--lime); color: var(--ink);
    box-shadow: 0 0 calc(5 * var(--u)) rgba(212,245,60,.35); }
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
      <button id="ppHomeBtn">Startseite</button>
      <button id="ppDesign">Design: ${next.name}</button>
      <button id="ppForget">Entkoppeln</button>
      <button class="main" id="ppPairBtn">Uhr koppeln</button>
    </div>
    <div id="ppHome">
      <div class="brand">
        <img src="logo.svg" alt="">
        <div class="wordmark">Padel <b>Punto</b><br>Panel</div>
        <div class="tag">Der Spielstand von der Uhr – groß am Platz</div>
        <div id="ppHomeCode"></div>
      </div>
      <div class="steps">
        <div class="step" id="ppStep1"><em>1</em><b></b><span></span></div>
        <button id="ppHomePair">Uhr koppeln</button>
        <div class="step" id="ppStep2"><em>2</em><b></b><span></span></div>
        <div class="step" id="ppStep3"><em>3</em><b></b><span></span></div>
      </div>
    </div>
    <div id="ppPair">
      <div class="label2" id="ppPairLabel">UHR KOPPELN</div>
      <div id="ppPairCode"></div>
      <div class="how" id="ppPairHow"></div>
      <div id="ppPairLeft"></div>
      <div class="again">
        <button id="ppPairAgain">Neu starten</button>
        <button id="ppPairCancel">Abbrechen</button>
      </div>
      <div class="answer">
        <button class="main" id="ppPairYes">Passt</button>
        <button id="ppPairNo">Nein</button>
      </div>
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
  document.getElementById('ppPairCancel').addEventListener('click', (e) => {
    e.stopPropagation()
    if (window.Panel) Panel.cancelPairing()
  })
  document.getElementById('ppHomePair').addEventListener('click', pair)
  const answer = (ok) => (e) => {
    e.stopPropagation()
    if (window.Panel) Panel.confirmPairing(ok)
  }
  document.getElementById('ppPairYes').addEventListener('click', answer(true))
  document.getElementById('ppPairNo').addEventListener('click', answer(false))
  // "Entkoppeln" asks once more: the first tap turns it into "Wirklich?" for a few seconds.
  const forget = document.getElementById('ppForget')
  let sure = null
  forget.addEventListener('click', () => {
    showBar()
    if (!sure) {
      forget.textContent = 'Wirklich entkoppeln?'
      forget.classList.add('warn')
      sure = setTimeout(() => {
        sure = null
        forget.textContent = 'Entkoppeln'
        forget.classList.remove('warn')
      }, 3000)
      return
    }
    clearTimeout(sure)
    sure = null
    forget.textContent = 'Entkoppeln'
    forget.classList.remove('warn')
    if (window.Panel) Panel.forgetWatch()
  })
  document.getElementById('ppHomeBtn').addEventListener('click', () => {
    bar.classList.remove('on')
    goHome()
  })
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
    document.body.classList.add('pp-home')
    renderHome()
    draw(idleState())
  })
}
