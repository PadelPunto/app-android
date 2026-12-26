// Shared by the designs (band.html, board.html, duel.html, arena.html, court.html): takes the calls of
// MainActivity (setScore(text), setStatus(text), setPanel(p) …), keeps the match time running and has the
// tools a design draws with (bump, fit, replay …). Each design loads, in this order: texts.js (words),
// score.js (message → state), home.js (start screen and pairing) and this file, and brings its own
// render(state). Protocol: PROTOCOL.md in github.com/PadelPunto/protocol.
// With ?demo in the address (in a browser) the page plays demo.js instead.

// After the match the result stays this long, then the start screen comes back.
const HOME_AFTER_MS = 3 * 60 * 1000
// The watch reconnects by itself after short drops; only when it stays away this long (app closed
// on the watch, watch off or out of range) the running match counts as cut off.
const LOST_MS = 15000
// A message this much late does not turn the match clock back.
const LATE_MS = 5000
// How long the LED designs announce a won game or set (as long as the banner of Studio runs).
const ANNOUNCE_MS = 3600
const DEMO = /[?&]demo/.test(location.search)

let shown = null // last state drawn
let startedAt = null // match start for the running time (ms), null before a match
let endedAt = null
let matchId = null
let homeTimer = null
let lostTimer = null
let panel = { code: '', pairLeft: 0, checking: false, check: 0, watch: '', connected: false }
// false while Android has not given the Bluetooth permission (MainActivity calls setPermission)
let permission = true
// false while Bluetooth is switched off (MainActivity calls setBluetooth)
let bluetooth = true
// true while the screen is pinned (MainActivity calls setPinned)
let pinned = false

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

// ---- called by MainActivity ----

function setScore(text) {
  let m
  try {
    m = JSON.parse(text)
  } catch (e) {
    return
  }
  // Only a whole message is shown; one with a broken field is dropped (the next one comes soon).
  if (!validMessage(m)) return
  m = tidyMessage(m)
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
  // the app sends the last message again (same text), so the start kept for it wins if earlier; also
  // if only a few seconds earlier, so the clock does not jump back when a message took longer. A
  // match left on the watch and resumed later comes with less time (the break does not count).
  startedAt = Date.now() - (m.t || 0) * 1000
  try {
    const kept = JSON.parse(sessionStorage.getItem('start') || 'null')
    const same = kept && kept.id === m.id && (kept.text === text || startedAt - kept.at < LATE_MS)
    if (same && kept.at < startedAt) startedAt = kept.at
    sessionStorage.setItem('start', JSON.stringify({ id: m.id, at: startedAt, text }))
  } catch (e) {}
  endedAt = over ? Date.now() : null
  clearTimeout(lostTimer)
  lostTimer = null
  // A newer format is shown as far as possible, with a word that Panel needs an update.
  document.getElementById('ppUpdate').textContent = m.v > PROTOCOL ? t('update') : ''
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
  closeView()
  renderHome()
}

// Called by the app: whether Android gives the Bluetooth permission. Without it the buttons
// "Uhr koppeln" become "Erlaubnis geben" (MainActivity.askPermission asks again or opens the
// app's settings, if Android no longer asks).
function setPermission(ok) {
  permission = !!ok
  renderHome()
}

// Called by the app: whether Bluetooth is switched on.
function setBluetooth(on) {
  bluetooth = !!on
  renderHome()
}

// Called by the app: whether Android has pinned the screen (Panel cannot be left by accident).
function setPinned(on) {
  pinned = !!on
  renderHome()
}

function setStatus(text) {
  for (const id of ['ppStatus', 'ppViewStatus']) {
    const el = document.getElementById(id)
    if (el) el.textContent = text
  }
}

function setPanel(p) {
  if (panel.connected && !p.connected) watchGone()
  if (p.connected) {
    clearTimeout(lostTimer)
    lostTimer = null
  }
  panel = p
  if (!document.getElementById('ppHome')) return // see renderHome
  const name = 'PPP-' + p.code
  document.getElementById('ppCode').textContent = name
  document.getElementById('ppWatch').textContent = p.watch
    ? t(p.connected ? 'watchOn' : 'watchOff', { w: p.watch })
    : t('noWatch')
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
    draw(Object.assign({}, shown, { hint: [t('lost'), -1], win: null, time: nowTime() }))
    clearTimeout(homeTimer)
    homeTimer = setTimeout(goHome, HOME_AFTER_MS)
  }, LOST_MS)
}

// ---- drawing ----

function draw(s) {
  shown = s
  // The next point ends an announcement that is still running ("GAME" must not cover the new score);
  // render() starts it again if this message has won something itself.
  for (const el of document.querySelectorAll('.go, .win, .flash')) el.classList.remove('go', 'win', 'flash')
  render(s)
}

// The match time, once a second right when the second changes, so none is skipped or shown twice. The
// start screen covers the board, so it stands still there.
function tickTime() {
  if (window.renderTime && !document.body.classList.contains('pp-home')) renderTime(nowTime())
  const played = startedAt === null ? 0 : Math.max(0, Date.now() - startedAt)
  setTimeout(tickTime, 1000 - (played % 1000) + 5)
}
if (!DEMO) setTimeout(tickTime, 1000)

// What the middle box of the LED designs says, as [word, team (-1 = none)]: what was just won while it is
// announced (ANNOUNCE_MS), then the hint ("change of ends" often comes with a won game); '' = the time.
function midWord(s, announce) {
  if (announce && s.win !== null) return [s.winWord, s.win]
  return s.hint || ['', -1]
}

// Sets the text of el only when it changed: the same text again would cost a layout and a repaint.
function setText(el, text) {
  text = String(text)
  if (el.textContent === text) return false
  el.textContent = text
  return true
}

// The finished sets of team i as cells, white where it won the set.
function setCells(el, sets, i) {
  const key = sets.map((g) => g.join(':')).join(' ')
  if (el.dataset.sets === key) return
  el.dataset.sets = key
  el.textContent = ''
  sets.forEach((g) => {
    const cell = document.createElement('span')
    cell.textContent = g[i]
    if (g[i] > g[1 - i]) cell.className = 'won'
    el.appendChild(cell)
  })
}

// Restarting an animation and measuring a name both make the browser lay out the page at once. So
// render() only notes them, and settle() does them together before the next frame, with one layout.
const replays = new Map()
const fits = new Set()
let settling = false
function settleSoon() {
  if (settling) return
  settling = true
  Promise.resolve().then(settle)
}
function settle() {
  settling = false
  const names = [...fits]
  names.forEach((el) => (el.style.fontSize = ''))
  void document.body.offsetWidth
  const sizes = names.map((el) =>
    el.scrollWidth > el.clientWidth ? (parseFloat(getComputedStyle(el).fontSize) * el.clientWidth * 0.98) / el.scrollWidth + 'px' : '',
  )
  names.forEach((el, i) => sizes[i] && (el.style.fontSize = sizes[i]))
  replays.forEach((cls, el) => el.classList.add(cls))
  fits.clear()
  replays.clear()
}

// Sets the text of el and plays the bump animation when it changed.
function bump(el, text) {
  if (setText(el, text)) replay(el, 'bump')
}

// A name too long for its place (8 wide letters, three sets) gets smaller letters.
function fit(el) {
  fits.add(el)
  settleSoon()
}

// Plays the CSS animation class cls on el again from the start.
function replay(el, cls) {
  el.classList.remove(cls)
  replays.set(el, cls)
  settleSoon()
}

if (DEMO) {
  window.addEventListener('DOMContentLoaded', () => translate(document))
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
