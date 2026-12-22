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
//   (-1 draw) or null, winWord: 'SPIEL' | 'SATZ' | 'SIEG' (in the tablet's language), over: the match is over, time: '52:10'
const DESIGNS = [
  { file: 'arena.html', name: 'Arena' },
  { file: 'court.html', name: 'Court' },
]
// Team colors in the order of Padel Punto (field c): green, blue, orange, pink, purple, red, cyan, white
const COLORS = ['#5ee08a', '#6aa8ff', '#ffa24c', '#ff6fae', '#b48cff', '#ff5a5f', '#4fd8e0', '#e8ecef']
// Their names, as on the watch (locales/ in watch-zepp): a team without a name of its own is
// called by its color there, and so here too.
const COLOR_NAMES = {
  de: ['GRÜN', 'BLAU', 'ORANGE', 'PINK', 'LILA', 'ROT', 'TÜRKIS', 'WEISS'],
  en: ['GREEN', 'BLUE', 'ORANGE', 'PINK', 'PURPLE', 'RED', 'TURQUOISE', 'WHITE'],
  es: ['VERDE', 'AZUL', 'NARANJA', 'ROSA', 'MORADO', 'ROJO', 'TURQUESA', 'BLANCO'],
  it: ['VERDE', 'BLU', 'ARANCIONE', 'ROSA', 'VIOLA', 'ROSSO', 'TURCHESE', 'BIANCO'],
  fr: ['VERT', 'BLEU', 'ORANGE', 'ROSE', 'VIOLET', 'ROUGE', 'TURQUOISE', 'BLANC'],
}
// The texts in the languages of Padel Punto; the padel words are those of the watch (locales/ in
// watch-zepp). {n}, {w} and {name} are filled in by t(). "yes" is the word the watch names in its
// own text ("Dort 'Passt' tippen"), "pair" the button it names ("Am Tablet 'Uhr koppeln' tippen").
const TEXTS = {
  de: {
    deuce: 'Einstand', deuceN: 'Einstand {n}/3', golden: 'Golden Point', star: 'Star Point', tb: 'Tiebreak', mtb: 'Match-Tiebreak',
    gameBall: 'Spielball', setBall: 'Satzball', matchBall: 'Matchball',
    switch: 'Seitenwechsel', ended: 'Match beendet', paused: 'Unterbrochen', drawn: 'Unentschieden', won: 'Sieg', lost: 'Uhr getrennt',
    winGame: 'SPIEL', winSet: 'SATZ', winMatch: 'SIEG', winDraw: 'UNENTSCHIEDEN',
    set: 'SATZ {n}', end: 'ENDE', setsEnd: 'SÄTZE · ENDE', team: 'TEAM', sets: 'SÄTZE', games: 'SPIELE', points: 'PUNKTE', serve: 'AUFSCHLAG',
    watchOn: '{w} verbunden', watchOff: '{w} nicht verbunden', noWatch: 'Keine Uhr gekoppelt',
    pairAsk: 'ZEIGT DIE UHR DIESE ZAHL?', pairTitle: 'UHR KOPPELN', pairAskHow: 'Gleiche Zahl auf der Uhr? Dann „Passt“ – sonst „Nein“',
    pairWait: 'Einen Moment …', pairHow: 'Auf der Uhr den Panel-Knopf neben dem Logo (ältere Version: Optionen › „Panel koppeln“), dann „Koppeln“', pairLeft: 'noch {n} s',
    step1: 'Uhr koppeln', step1How: 'Einmalig: Knopf tippen, dann auf der Uhr den Panel-Knopf neben dem Logo (ältere Version: Optionen)', step1Done: '{w} ist gekoppelt',
    step2: 'Match starten', step2How: 'Auf der Uhr in Padel Punto ein neues Match beginnen',
    step3: 'Spielen', step3On: '{w} ist verbunden – gleich geht’s los', step3How: 'Der Spielstand erscheint hier groß, Punkt für Punkt',
    home: 'Startseite', design: 'Design: {name}', forget: 'Entkoppeln', forgetSure: 'Wirklich entkoppeln?', pair: 'Uhr koppeln',
    again: 'Neu starten', cancel: 'Abbrechen', yes: 'Passt', no: 'Nein', tag: 'Der Spielstand von der Uhr – groß am Platz',
    permTitle: 'Bluetooth erlauben', permHow: 'Ohne die Bluetooth-Erlaubnis findet die Uhr das Panel nicht', permAsk: 'Erlaubnis geben', update: 'Panel bitte aktualisieren',
  },
  en: {
    deuce: 'Deuce', deuceN: 'Deuce {n}/3', golden: 'Golden Point', star: 'Star Point', tb: 'Tiebreak', mtb: 'Match tiebreak',
    gameBall: 'Game point', setBall: 'Set point', matchBall: 'Match point',
    switch: 'Change ends', ended: 'Match ended', paused: 'Paused', drawn: 'Draw', won: 'Win', lost: 'Watch disconnected',
    winGame: 'GAME', winSet: 'SET', winMatch: 'WIN', winDraw: 'DRAW',
    set: 'SET {n}', end: 'END', setsEnd: 'SETS · END', team: 'TEAM', sets: 'SETS', games: 'GAMES', points: 'POINTS', serve: 'SERVE',
    watchOn: '{w} connected', watchOff: '{w} not connected', noWatch: 'No watch paired',
    pairAsk: 'DOES THE WATCH SHOW THIS NUMBER?', pairTitle: 'PAIR WATCH', pairAskHow: 'Same number on the watch? Then “Yes” – otherwise “No”',
    pairWait: 'One moment …', pairHow: 'On the watch, the Panel button next to the logo (older version: Options › “Pair panel”), then “Pair”', pairLeft: '{n} s left',
    step1: 'Pair watch', step1How: 'Once: tap the button, then on the watch the Panel button next to the logo (older version: Options)', step1Done: '{w} is paired',
    step2: 'Start a match', step2How: 'Start a new match in Padel Punto on the watch',
    step3: 'Play', step3On: '{w} is connected – here we go', step3How: 'The score appears here in big, point by point',
    home: 'Home', design: 'Design: {name}', forget: 'Unpair', forgetSure: 'Really unpair?', pair: 'Pair watch',
    again: 'Start again', cancel: 'Cancel', yes: 'Yes', no: 'No', tag: 'The score from your watch – big at the court',
    permTitle: 'Allow Bluetooth', permHow: 'Without the Bluetooth permission the watch cannot find Panel', permAsk: 'Allow', update: 'Please update Panel',
  },
  es: {
    deuce: 'Iguales', deuceN: 'Iguales {n}/3', golden: 'Punto de oro', star: 'Star Point', tb: 'Tie-break', mtb: 'Super tie-break',
    gameBall: 'Bola de juego', setBall: 'Bola de set', matchBall: 'Bola de partido',
    switch: 'Cambio de lado', ended: 'Partido terminado', paused: 'En pausa', drawn: 'Empate', won: 'Gana', lost: 'Reloj desconectado',
    winGame: 'JUEGO', winSet: 'SET', winMatch: 'GANA', winDraw: 'EMPATE',
    set: 'SET {n}', end: 'FIN', setsEnd: 'SETS · FIN', team: 'EQUIPO', sets: 'SETS', games: 'JUEGOS', points: 'PUNTOS', serve: 'SAQUE',
    watchOn: '{w} conectado', watchOff: '{w} no conectado', noWatch: 'Ningún reloj vinculado',
    pairAsk: '¿MUESTRA EL RELOJ ESTE NÚMERO?', pairTitle: 'VINCULAR RELOJ', pairAskHow: '¿El mismo número en el reloj? Entonces «Sí», si no «No»',
    pairWait: 'Un momento …', pairHow: 'En el reloj, el botón Panel junto al logo (versión anterior: Opciones › «Vincular panel») y luego «Vincular»', pairLeft: 'quedan {n} s',
    step1: 'Vincular reloj', step1How: 'Una sola vez: toca el botón y, en el reloj, el botón Panel junto al logo (versión anterior: Opciones)', step1Done: '{w} está vinculado',
    step2: 'Empezar partido', step2How: 'Empieza un partido nuevo en Padel Punto en el reloj',
    step3: 'Jugar', step3On: '{w} está conectado – ¡a jugar!', step3How: 'El marcador aparece aquí en grande, punto a punto',
    home: 'Inicio', design: 'Diseño: {name}', forget: 'Desvincular', forgetSure: '¿Desvincular de verdad?', pair: 'Vincular reloj',
    again: 'Empezar de nuevo', cancel: 'Cancelar', yes: 'Sí', no: 'No', tag: 'El marcador de tu reloj – en grande en la pista',
    permTitle: 'Permitir Bluetooth', permHow: 'Sin el permiso de Bluetooth el reloj no encuentra el panel', permAsk: 'Dar permiso', update: 'Actualiza Panel',
  },
  it: {
    deuce: 'Parità', deuceN: 'Parità {n}/3', golden: 'Golden Point', star: 'Star Point', tb: 'Tie-break', mtb: 'Super tie-break',
    gameBall: 'Game point', setBall: 'Set point', matchBall: 'Match point',
    switch: 'Cambio campo', ended: 'Partita terminata', paused: 'In pausa', drawn: 'Pareggio', won: 'Vince', lost: 'Orologio scollegato',
    winGame: 'GAME', winSet: 'SET', winMatch: 'VINCE', winDraw: 'PAREGGIO',
    set: 'SET {n}', end: 'FINE', setsEnd: 'SET · FINE', team: 'SQUADRA', sets: 'SET', games: 'GAME', points: 'PUNTI', serve: 'SERVIZIO',
    watchOn: '{w} collegato', watchOff: '{w} non collegato', noWatch: 'Nessun orologio associato',
    pairAsk: 'L’OROLOGIO MOSTRA QUESTO NUMERO?', pairTitle: 'ASSOCIA OROLOGIO', pairAskHow: 'Stesso numero sull’orologio? Allora «Sì», altrimenti «No»',
    pairWait: 'Un momento …', pairHow: 'Sull’orologio, il pulsante Panel accanto al logo (versione precedente: Opzioni › «Associa panel»), poi «Associa»', pairLeft: 'ancora {n} s',
    step1: 'Associa orologio', step1How: 'Una volta sola: tocca il pulsante, poi sull’orologio il pulsante Panel accanto al logo (versione precedente: Opzioni)', step1Done: '{w} è associato',
    step2: 'Inizia la partita', step2How: 'Inizia una nuova partita in Padel Punto sull’orologio',
    step3: 'Gioca', step3On: '{w} è collegato – si parte', step3How: 'Il punteggio appare qui in grande, punto dopo punto',
    home: 'Home', design: 'Design: {name}', forget: 'Dissocia', forgetSure: 'Dissociare davvero?', pair: 'Associa orologio',
    again: 'Ricomincia', cancel: 'Annulla', yes: 'Sì', no: 'No', tag: 'Il punteggio dal tuo orologio – in grande a bordo campo',
    permTitle: 'Consenti Bluetooth', permHow: 'Senza l’autorizzazione Bluetooth l’orologio non trova il panel', permAsk: 'Consenti', update: 'Aggiorna Panel',
  },
  fr: {
    deuce: 'Égalité', deuceN: 'Égalité {n}/3', golden: 'Golden Point', star: 'Star Point', tb: 'Tie-break', mtb: 'Super tie-break',
    gameBall: 'Balle de jeu', setBall: 'Balle de set', matchBall: 'Balle de match',
    switch: 'Changement de côté', ended: 'Match terminé', paused: 'En pause', drawn: 'Égalité', won: 'Gagne', lost: 'Montre déconnectée',
    winGame: 'JEU', winSet: 'SET', winMatch: 'GAGNE', winDraw: 'ÉGALITÉ',
    set: 'SET {n}', end: 'FIN', setsEnd: 'SETS · FIN', team: 'ÉQUIPE', sets: 'SETS', games: 'JEUX', points: 'POINTS', serve: 'SERVICE',
    watchOn: '{w} connectée', watchOff: '{w} non connectée', noWatch: 'Aucune montre associée',
    pairAsk: 'LA MONTRE AFFICHE-T-ELLE CE NOMBRE ?', pairTitle: 'ASSOCIER LA MONTRE', pairAskHow: 'Même nombre sur la montre ? Alors « Oui », sinon « Non »',
    pairWait: 'Un instant …', pairHow: 'Sur la montre, le bouton Panel à côté du logo (ancienne version : Options › « Associer le panel »), puis « Associer »', pairLeft: 'encore {n} s',
    step1: 'Associer la montre', step1How: 'Une seule fois : touchez le bouton, puis sur la montre le bouton Panel à côté du logo (ancienne version : Options)', step1Done: '{w} est associée',
    step2: 'Lancer un match', step2How: 'Lancez un nouveau match dans Padel Punto sur la montre',
    step3: 'Jouer', step3On: '{w} est connectée – c’est parti', step3How: 'Le score s’affiche ici en grand, point après point',
    home: 'Accueil', design: 'Design : {name}', forget: 'Dissocier', forgetSure: 'Vraiment dissocier ?', pair: 'Associer la montre',
    again: 'Recommencer', cancel: 'Annuler', yes: 'Oui', no: 'Non', tag: 'Le score de votre montre – en grand au bord du terrain',
    permTitle: 'Autoriser le Bluetooth', permHow: 'Sans l’autorisation Bluetooth, la montre ne trouve pas le panel', permAsk: 'Autoriser', update: 'Mettez Panel à jour',
  },
}
// The language of the tablet (or ?lang=fr in the address, for pictures and tests); English for
// any other language.
function pickLang() {
  const asked = /[?&]lang=([a-z]{2})/.exec(location.search)
  const lang = asked ? asked[1] : String((typeof navigator !== 'undefined' && navigator.language) || '').slice(0, 2).toLowerCase()
  return TEXTS[lang] ? lang : 'en'
}
const LANG = pickLang()
function t(key, vars) {
  let text = TEXTS[LANG][key]
  for (const k in vars || {}) text = text.replace('{' + k + '}', vars[k])
  return text
}
// Fills every element that names its text in data-t (the fixed words of a design).
function translate(root) {
  root.querySelectorAll('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)))
}
// The hints the watch sends as keys (field h), and the word for what was just won (field e).
const HINTS = ['deuce', 'deuceN', 'golden', 'star', 'tb', 'mtb']
const WIN_WORD = { game: 'winGame', set: 'winSet', match: 'winMatch' }
// The version of the score message (field v) this page knows; the watch may be newer.
const PROTOCOL = 1
const CONTROLS_MS = 8000
// After the match the result stays this long, then the start screen comes back.
const HOME_AFTER_MS = 3 * 60 * 1000
// The watch reconnects by itself after short drops; only when it stays away this long (app closed
// on the watch, watch off or out of range) the running match counts as cut off.
const LOST_MS = 15000
// A message this much late does not turn the match clock back.
const LATE_MS = 5000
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

// A whole score message (PROTOCOL.md): games and sets are plain counts, winner and server a team, as
// they come from Bluetooth and must never be anything else.
function validMessage(m) {
  const pair = (a) => Array.isArray(a) && a.length === 2
  const counts = (a) => pair(a) && a.every((n) => Number.isInteger(n) && n >= 0)
  const validSet = (x) => !!x && (x.m ? counts(x.t) : counts(x.g) && (x.t === undefined || counts(x.t)))
  // winner and server pick a team: anything else would break the designs (teams[w] is undefined)
  const team = (x, ...extra) => x === undefined || [0, 1, ...extra].includes(x)
  return (
    !!m && Number.isInteger(m.v) && m.v > 0 && pair(m.p) && counts(m.g) && Array.isArray(m.s) && m.s.every(validSet) &&
    team(m.w, -1, null) && team(m.sv)
  )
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
  renderHome()
}

// Called by the app: whether Android gives the Bluetooth permission. Without it the buttons
// "Uhr koppeln" become "Erlaubnis geben" (MainActivity.askPermission asks again or opens the
// app's settings, if Android no longer asks).
function setPermission(ok) {
  permission = !!ok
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

// The pairing overlay: first a moment of looking for other tablets with the same code, then the
// code with the countdown, then the check number of the watch that wants to pair ("Passt"/"Nein").
function renderPair(p) {
  const el = document.getElementById('ppPair')
  const asking = p.check > 0
  el.classList.toggle('on', p.pairLeft > 0 || p.checking || asking)
  el.classList.toggle('ask', asking)
  el.classList.toggle('wait', !!p.checking)
  document.getElementById('ppPairLabel').textContent = t(asking ? 'pairAsk' : 'pairTitle')
  document.getElementById('ppPairCode').textContent = asking ? String(p.check) : 'PPP-' + p.code
  document.getElementById('ppPairHow').textContent = t(asking ? 'pairAskHow' : p.checking ? 'pairWait' : 'pairHow')
  document.getElementById('ppPairLeft').textContent = p.checking || asking ? '' : t('pairLeft', { n: p.pairLeft })
}

// The start screen: three steps (pair, start a match, play); the current one is lit, the ones
// done get a tick. Step 1 has the pair button while no watch is paired.
function renderHome() {
  const step = !permission || !panel.watch ? 1 : !panel.connected ? 2 : 3
  const texts = {
    1: !permission
      ? [t('permTitle'), t('permHow')]
      : [t('step1'), !panel.watch ? t('step1How') : t('step1Done', { w: panel.watch })],
    2: [t('step2'), t('step2How')],
    3: [t('step3'), step === 3 ? t('step3On', { w: panel.watch }) : t('step3How')],
  }
  for (const n of [1, 2, 3]) {
    const el = document.getElementById('ppStep' + n)
    el.className = 'step' + (n < step ? ' done' : n === step ? ' now' : '')
    el.querySelector('b').textContent = texts[n][0]
    el.querySelector('span').textContent = texts[n][1]
  }
  const pairBtn = document.getElementById('ppHomePair')
  pairBtn.style.display = permission && panel.watch ? 'none' : ''
  pairBtn.textContent = t(permission ? 'pair' : 'permAsk')
  document.getElementById('ppPairBtn').textContent = t(permission ? 'pair' : 'permAsk')
  document.getElementById('ppHomeCode').textContent = panel.code ? 'PPP-' + panel.code : ''
  // also before the app reports (e.g. without the Bluetooth permission): no watch, nothing to unpair
  document.getElementById('ppForget').style.display = panel.watch ? '' : 'none'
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
  #ppCorner { position: fixed; left: 1.4vw; bottom: calc(1.2 * var(--u)); z-index: 8; display: flex; align-items: center;
    font: 600 calc(2.4 * var(--u)) Barlow; letter-spacing: .2em; color: var(--muted); opacity: .6; }
  #ppCorner > * + * { margin-left: .8vw; }
  #ppUpdate { color: var(--lime); }
  #ppUpdate:empty { display: none; }
  #ppDot { width: calc(1.2 * var(--u)); height: calc(1.2 * var(--u)); border-radius: 50%; background: var(--muted); }
  #ppDot.on { background: var(--lime); }
  #ppBar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center;
    padding: calc(2 * var(--u)) 2.5vw; background: rgba(11, 13, 15, .94); transform: translateY(110%); transition: transform .3s; }
  #ppBar button { margin-left: 2vw; }
  #ppBar.on { transform: none; }
  #ppBar .info { flex: 1; font: 600 calc(3 * var(--u)) Barlow; letter-spacing: .08em; color: var(--muted); }
  #ppBar .info b { color: var(--white); font-weight: 800; margin-right: 1.5vw; }
  #ppBar button, #ppPair button { font: 800 calc(3.6 * var(--u)) Barlow; letter-spacing: .08em; border: 0; border-radius: 99px;
    padding: calc(1.4 * var(--u)) 2.6vw; background: var(--tile); color: var(--white); }
  #ppBar button.warn { background: #e5484d; color: var(--white); }
  #ppBar button.main, #ppPair button.main { background: var(--lime); color: var(--ink); }
  #ppPair { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 10; display: none; flex-direction: column; align-items: center;
    justify-content: center; background: rgba(11, 13, 15, .97); text-align: center; }
  #ppPair > * + * { margin-top: calc(3 * var(--u)); }
  #ppPair button + button { margin-left: 3vw; }
  #ppPair.wait #ppPairCancel { margin-left: 0; }
  #ppPair.on { display: flex; }
  #ppPair .label2 { font: 600 calc(4 * var(--u)) Barlow; letter-spacing: .3em; color: var(--muted); }
  #ppPairCode { font: 900 calc(24 * var(--u))/1 Barlow; color: var(--lime); letter-spacing: .04em; }
  #ppPair .how { font: 600 calc(4.4 * var(--u)) Barlow; max-width: 84vw; text-align: center; }
  #ppPairLeft { font: 600 calc(3.6 * var(--u)) Barlow; color: var(--muted); }
  #ppPair .answer { display: none; }
  #ppPair.ask .answer { display: flex; }
  #ppPair .again { display: flex; }
  #ppPair.ask .again, #ppPair.ask #ppPairLeft, #ppPair.wait #ppPairAgain { display: none; }
  #ppPair .answer button { min-width: 22vw; }

  #ppHome { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 7; display: none; grid-template-columns: 1fr 1fr;
    align-items: center; grid-gap: 5vw; padding: 0 6vw;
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
  #ppHomeCode:empty { display: none; }
  #ppHome .steps { display: flex; flex-direction: column; }
  #ppHome .step ~ .step { margin-top: calc(2.4 * var(--u)); }
  .step { display: grid; grid-template-columns: calc(9 * var(--u)) 1fr; align-items: center; grid-column-gap: 2vw; padding: calc(2.6 * var(--u)) 2vw;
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
  #ppHomePair { align-self: flex-start; margin: calc(1.8 * var(--u)) 0 0 calc(11 * var(--u)); font: 800 calc(4 * var(--u)) Barlow; letter-spacing: .06em;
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
    <div id="ppCorner"><span id="ppDot"></span><span id="ppCode"></span><span id="ppUpdate"></span></div>
    <div id="ppBar">
      <div class="info"><b id="ppWatch"></b><span id="ppStatus"></span></div>
      <button id="ppHomeBtn">${t('home')}</button>
      <button id="ppDesign">${t('design', { name: next.name })}</button>
      <button id="ppForget">${t('forget')}</button>
      <button class="main" id="ppPairBtn">${t('pair')}</button>
    </div>
    <div id="ppHome">
      <div class="brand">
        <img src="logo.svg" alt="">
        <div class="wordmark">Padel <b>Punto</b><br>Panel</div>
        <div class="tag">${t('tag')}</div>
        <div id="ppHomeCode"></div>
      </div>
      <div class="steps">
        <div class="step" id="ppStep1"><em>1</em><b></b><span></span></div>
        <button id="ppHomePair">${t('pair')}</button>
        <div class="step" id="ppStep2"><em>2</em><b></b><span></span></div>
        <div class="step" id="ppStep3"><em>3</em><b></b><span></span></div>
      </div>
    </div>
    <div id="ppPair">
      <div class="label2" id="ppPairLabel"></div>
      <div id="ppPairCode"></div>
      <div class="how" id="ppPairHow"></div>
      <div id="ppPairLeft"></div>
      <div class="again">
        <button id="ppPairAgain">${t('again')}</button>
        <button id="ppPairCancel">${t('cancel')}</button>
      </div>
      <div class="answer">
        <button class="main" id="ppPairYes">${t('yes')}</button>
        <button id="ppPairNo">${t('no')}</button>
      </div>
    </div>`
  document.body.appendChild(wrap)
  document.documentElement.lang = LANG
  translate(document)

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
    if (!window.Panel) return
    if (permission) Panel.startPairing()
    else Panel.askPermission()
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
      forget.textContent = t('forgetSure')
      forget.classList.add('warn')
      sure = setTimeout(() => {
        sure = null
        forget.textContent = t('forget')
        forget.classList.remove('warn')
      }, 3000)
      return
    }
    clearTimeout(sure)
    sure = null
    forget.textContent = t('forget')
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
