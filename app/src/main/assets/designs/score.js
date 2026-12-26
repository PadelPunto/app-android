// Turns a message of the watch (PROTOCOL.md) into the state a design draws. Only pure functions: nothing
// here touches the page.
//
// The state for render():
//   teams: [{ name, color }], points: ['15', '0'], games: [4, 3], sets: [[6, 4], ...] (finished,
//   a match tiebreak as its points), set: number of the running set, serve: 0 | 1,
//   hint: [text, team (-1 = none)] or null, win: team that just won a game, set or match
//   (-1 draw) or null, winWord: 'SPIEL' | 'SATZ' | 'SIEG' (in the tablet's language), over: the match is over, time: '52:10'

// Team colors in the order of Padel Punto (field c): green, blue, orange, pink, purple, red, cyan, white
const COLORS = ['#5ee08a', '#6aa8ff', '#ffa24c', '#ff6fae', '#b48cff', '#ff5a5f', '#4fd8e0', '#e8ecef']
// The hints the watch sends as keys (field h), and the word for what was just won (field e).
const HINTS = ['deuce', 'deuceN', 'golden', 'star', 'tb', 'mtb']
const EVENTS = ['point', 'game', 'set', 'match', 'switch', 'undo', 'sync', 'end', 'leave']
// The watch allows 8 characters; a longer name is cut.
const NAME_MAX = 24
const WIN_WORD = { game: 'winGame', set: 'winSet', match: 'winMatch' }
// The version of the score message (field v) this page knows; the watch may be newer.
const PROTOCOL = 1

// The color of team i (0 or 1) from the field c; without a valid one green and blue, as on the watch.
function colorIndex(c, i) {
  const k = c && c[i]
  return Number.isInteger(k) && k >= 0 && k < COLORS.length ? k : i
}

// Default name of team i when the watch sends none: its color, GRÜN, BLUE, VERDE …
function teamName(c, i) {
  return COLOR_NAMES[LANG][colorIndex(c, i)]
}

// Before the first message: an empty scoreboard with the default names.
function idleState() {
  return {
    teams: [0, 1].map((i) => ({ name: teamName(null, i), color: COLORS[i] })),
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

// What the next point means: [text, team] for a match, set or game ball (t('matchBall') …), or null if it does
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
  if (!set) return [t('gameBall'), team]
  const sets = (m.s || []).filter((x) => (x.m ? x.t : x.g)[team] > (x.m ? x.t : x.g)[1 - team])
  const need = r.b === 1 ? 1 : 2
  return [t(sets.length + 1 >= need ? 'matchBall' : 'setBall'), team]
}

function toState(m) {
  const teams = [0, 1].map((i) => ({
    name: (m.n && m.n[i]) || teamName(m.c, i),
    color: COLORS[colorIndex(m.c, i)],
  }))
  const over = m.p[0] === ''
  const sets = (m.s || []).map((s) => (s.m ? s.t : s.g))
  let hint = null
  if (m.h) hint = [HINTS.includes(m.h.k) ? t(m.h.k, { n: m.h.n }) : '', -1]
  // game, set or match ball; in a tiebreak it replaces "Tiebreak" when it comes
  if (!over && (!m.h || m.h.k === 'tb' || m.h.k === 'mtb')) hint = ballWord(m) || hint
  // the change of ends also comes with a won game or set (sw), whose event comes first
  if (m.e === 'switch' || m.sw) hint = [t('switch'), -1]
  if (m.e === 'end' && !over) hint = [t('ended'), -1]
  if (m.e === 'leave') hint = [t('paused'), -1]
  // After the match the winner stays as the hint (also after a later sync, which has no w).
  if (over) {
    const won = [0, 0]
    sets.forEach((g) => won[g[0] > g[1] ? 0 : 1]++)
    hint = won[0] === won[1] ? [t('drawn'), -1] : [t('won'), won[0] > won[1] ? 0 : 1]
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
    winWord: m.w === -1 ? t('winDraw') : WIN_WORD[m.e] ? t(WIN_WORD[m.e]) : '',
    over: finished,
    won: over, // someone won (not just ended on the watch)
    time: '',
  }
}

// A whole score message (PROTOCOL.md): points are labels, games and sets plain counts, winner and server
// a team, as they come from Bluetooth and must never be anything else.
function validMessage(m) {
  const pair = (a) => Array.isArray(a) && a.length === 2
  const counts = (a) => pair(a) && a.every((n) => Number.isInteger(n) && n >= 0 && n <= 999)
  // 0, 15, 30, 40, AD or a tiebreak count; both are empty once the match is won
  const label = (x) => (typeof x === 'string' || typeof x === 'number') && /^(\d{1,3}|AD)$/.test(String(x))
  const labels = (a) => pair(a) && (a.every(label) || a.every((x) => x === ''))
  const validSet = (x) => !!x && (x.m ? counts(x.t) : counts(x.g) && (x.t === undefined || counts(x.t)))
  // winner and server pick a team: anything else would break the designs (teams[w] is undefined)
  const team = (x, ...extra) => x === undefined || [0, 1, ...extra].includes(x)
  return (
    !!m && Number.isInteger(m.v) && m.v > 0 && labels(m.p) && counts(m.g) && Array.isArray(m.s) && m.s.length <= 5 && m.s.every(validSet) &&
    team(m.w, -1, null) && team(m.sv)
  )
}

// The other fields of a valid message only add to the score, so a broken one falls back to its default
// (color name, no hint, time 0 …) instead of dropping the score.
function tidyMessage(m) {
  const object = (x) => (x && typeof x === 'object' ? x : {})
  const count = (x, max) => Number.isInteger(x) && x >= 0 && x <= max
  const name = (x) => (typeof x === 'string' ? Array.from(x.trim()).slice(0, NAME_MAX).join('') : '')
  const h = object(m.h)
  const r = object(m.r)
  let hint = typeof h.k === 'string' ? { k: h.k, n: h.n } : null
  if (hint && hint.k === 'deuceN' && !count(hint.n, 99)) hint = { k: 'deuce' }
  return Object.assign({}, m, {
    id: Number.isInteger(m.id) ? m.id : 0,
    e: EVENTS.includes(m.e) ? m.e : '',
    n: [0, 1].map((i) => name(object(m.n)[i])),
    h: hint,
    r: Object.assign({}, r, { gs: count(r.gs, 99) ? r.gs : 0 }),
    t: count(m.t, 359999) ? m.t : 0,
  })
}
