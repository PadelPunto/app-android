// Demo for the design drafts: plays a short game in a loop and calls render(state, prev) of the
// page. A tap anywhere opens the next draft.
const DESIGNS = ['arena.html', 'court.html']
const TEAMS = [
  { name: 'TONI · MAX', color: '#5ee08a' },
  { name: 'LEA · SOFIA', color: '#6aa8ff' },
]
const SETS = [[6, 4]]
// p = points, g = games in the current set, s = serving team, hint = [text, team], win = team that won the game
const STEPS = [
  { p: ['0', '0'], g: [3, 3], s: 0 },
  { p: ['15', '0'], g: [3, 3], s: 0 },
  { p: ['15', '15'], g: [3, 3], s: 0 },
  { p: ['30', '15'], g: [3, 3], s: 0 },
  { p: ['40', '15'], g: [3, 3], s: 0, hint: ['Spielball', 0] },
  { p: ['40', '30'], g: [3, 3], s: 0, hint: ['Spielball', 0] },
  { p: ['40', '40'], g: [3, 3], s: 0, hint: ['Golden Point', -1] },
  { p: ['0', '0'], g: [4, 3], s: 1, win: 0 },
  { p: ['0', '15'], g: [4, 3], s: 1 },
  { p: ['15', '15'], g: [4, 3], s: 1 },
  { p: ['15', '30'], g: [4, 3], s: 1 },
  { p: ['15', '40'], g: [4, 3], s: 1, hint: ['Spielball', 1] },
  { p: ['0', '0'], g: [4, 4], s: 0, win: 1 },
]
const STEP_MS = 2600
const WIN_MS = 4200
const START = Date.now() - (52 * 60 + 10) * 1000

function matchTime() {
  const s = Math.floor((Date.now() - START) / 1000)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

function state(i) {
  const st = STEPS[i]
  return { teams: TEAMS, sets: SETS, set: SETS.length + 1, points: st.p, games: st.g, serve: st.s,
    hint: st.hint || null, win: st.win === undefined ? null : st.win, time: matchTime() }
}

// Sets the text of el and plays the bump animation when it changed.
function bump(el, text) {
  text = String(text)
  if (el.textContent === text) return
  el.textContent = text
  el.classList.remove('bump')
  void el.offsetWidth
  el.classList.add('bump')
}

let step = 0
let prev = null
function tick() {
  const now = state(step)
  render(now, prev)
  prev = now
  setTimeout(tick, now.win === null ? STEP_MS : WIN_MS)
  step = (step + 1) % STEPS.length
}
setInterval(() => window.renderTime && renderTime(matchTime()), 1000)

document.addEventListener('click', () => {
  const here = location.pathname.split('/').pop()
  location.href = DESIGNS[(DESIGNS.indexOf(here) + 1) % DESIGNS.length]
})
window.addEventListener('load', tick)
