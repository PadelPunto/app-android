// Protocol: PROTOCOL.md in github.com/PadelPunto/protocol.
// Shared by the designs (band.html, board.html, duel.html, arena.html, court.html): turns what the watch sends (PROTOCOL.md) into
// the state the page draws with render(state, prev), keeps the match time running, and adds the
// start screen (until the first score arrives) and the controls: the tablet code in a corner, and
// on a tap a bar with "Startseite" (the design is chosen there, not during the game). MainActivity calls setScore(text), setStatus(text) and setPanel(p).
// With ?demo in the address (in a browser) the page plays demo.js instead.
//
// The state for render():
//   teams: [{ name, color }], points: ['15', '0'], games: [4, 3], sets: [[6, 4], ...] (finished,
//   a match tiebreak as its points), set: number of the running set, serve: 0 | 1,
//   hint: [text, team (-1 = none)] or null, win: team that just won a game, set or match
//   (-1 draw) or null, winWord: 'SPIEL' | 'SATZ' | 'SIEG' (in the tablet's language), over: the match is over, time: '52:10'
// The first one is the standard (assets/index.html opens it until another is chosen). The names are
// the same in every language; the files keep theirs, as the tablet remembers the choice by file.
const DESIGNS = [
  { file: 'board.html', name: 'Classic' },
  { file: 'band.html', name: 'Stadium' },
  { file: 'duel.html', name: 'Versus' },
  { file: 'arena.html', name: 'Studio' },
  { file: 'court.html', name: 'Pista' },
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
    home: 'Startseite', forget: 'Entkoppeln', forgetSure: 'Wirklich entkoppeln?', pair: 'Uhr koppeln',
    again: 'Neu starten', cancel: 'Abbrechen', yes: 'Passt', no: 'Nein',
    permTitle: 'Bluetooth erlauben', permHow: 'Ohne die Bluetooth-Erlaubnis findet die Uhr das Panel nicht', permAsk: 'Erlaubnis geben', update: 'Panel bitte aktualisieren',
    pairOnce: 'Nur beim ersten Mal. Halte deine Uhr bereit.', paired: '{w} gekoppelt',
    running: 'Match läuft', runningHow: 'Beim nächsten Punkt kommt der Spielstand von selbst zurück', toScore: 'Zum Spielstand', start: 'Match starten',
    startHow: 'Starte es auf der Uhr in Padel Punto. Der Spielstand erscheint hier von selbst.', btTitle: 'Bluetooth einschalten',
    btHow: 'Ohne Bluetooth findet die Uhr das Panel nicht', btOff: 'Bluetooth ist aus', permOff: 'Erlaubnis fehlt', designs: 'Design', active: 'Aktiv',
    watch: 'Uhr', none: 'Keine', on: 'Verbunden', off: 'Verbindet sich, sobald ein Match läuft', info: 'Info', infoSub: 'Hilfe, Version', back: 'Zurück',
    nameHow: 'So heißt dieses Gerät per Bluetooth, solange Panel offen ist', webHow: 'Anleitungen, Hilfe und Feedback',
    private: 'Kein Internet, kein Konto', privateHow: 'Der Spielstand geht nur von der Uhr an dieses Gerät', pin: 'Bildschirm anheften',
    pinHow: 'Dann schließt niemand Panel aus Versehen', pinned: 'Angeheftet: Panel bleibt offen, bis du es hier löst', pinDo: 'Anheften', unpin: 'Lösen', fonts: 'Schriften',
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
    home: 'Home', forget: 'Unpair', forgetSure: 'Really unpair?', pair: 'Pair watch',
    again: 'Start again', cancel: 'Cancel', yes: 'Yes', no: 'No',
    permTitle: 'Allow Bluetooth', permHow: 'Without the Bluetooth permission the watch cannot find Panel', permAsk: 'Allow', update: 'Please update Panel',
    pairOnce: 'Only the first time. Have your watch ready.', paired: '{w} paired',
    running: 'Match running', runningHow: 'With the next point the score comes back by itself', toScore: 'Show score', start: 'Start a match',
    startHow: 'Start it in Padel Punto on the watch. The score appears here by itself.', btTitle: 'Turn on Bluetooth',
    btHow: 'Without Bluetooth the watch cannot find Panel', btOff: 'Bluetooth is off', permOff: 'Permission missing', designs: 'Design',
    active: 'Active', watch: 'Watch', none: 'None', on: 'Connected', off: 'Connects as soon as a match is running', info: 'Info', infoSub: 'Help, version', back: 'Back',
    nameHow: 'The Bluetooth name of this device while Panel is open', webHow: 'Guides, help and feedback', private: 'No internet, no account',
    privateHow: 'The score only goes from the watch to this device', pin: 'Pin the screen', pinHow: 'Then nobody closes Panel by accident', pinned: 'Pinned: Panel stays open until you unpin it here', pinDo: 'Pin', unpin: 'Unpin',
    fonts: 'Fonts',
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
    home: 'Inicio', forget: 'Desvincular', forgetSure: '¿Desvincular de verdad?', pair: 'Vincular reloj',
    again: 'Empezar de nuevo', cancel: 'Cancelar', yes: 'Sí', no: 'No',
    permTitle: 'Permitir Bluetooth', permHow: 'Sin el permiso de Bluetooth el reloj no encuentra el panel', permAsk: 'Dar permiso', update: 'Actualiza Panel',
    pairOnce: 'Solo la primera vez. Ten el reloj a mano.', paired: '{w} vinculado', running: 'Partido en curso', runningHow: 'Con el próximo punto el marcador vuelve solo', toScore: 'Ver marcador',
    start: 'Empezar partido', startHow: 'Empieza en Padel Punto en el reloj. El marcador aparece aquí solo.', btTitle: 'Activa el Bluetooth',
    btHow: 'Sin Bluetooth el reloj no encuentra el panel', btOff: 'Bluetooth desactivado', permOff: 'Falta el permiso', designs: 'Diseño',
    active: 'Activo', watch: 'Reloj', none: 'Ninguno', on: 'Conectado', off: 'Se conecta en cuanto hay un partido en curso', info: 'Info', infoSub: 'Ayuda, versión', back: 'Atrás',
    nameHow: 'Nombre Bluetooth de este dispositivo mientras Panel está abierto', webHow: 'Guías, ayuda y comentarios',
    private: 'Sin internet, sin cuenta', privateHow: 'El marcador solo va del reloj a este dispositivo', pin: 'Fijar la pantalla',
    pinHow: 'Así nadie cierra Panel sin querer', pinned: 'Fijada: Panel sigue abierto hasta que la sueltes aquí', pinDo: 'Fijar', unpin: 'Soltar', fonts: 'Fuentes',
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
    home: 'Home', forget: 'Dissocia', forgetSure: 'Dissociare davvero?', pair: 'Associa orologio',
    again: 'Ricomincia', cancel: 'Annulla', yes: 'Sì', no: 'No',
    permTitle: 'Consenti Bluetooth', permHow: 'Senza l’autorizzazione Bluetooth l’orologio non trova il panel', permAsk: 'Consenti', update: 'Aggiorna Panel',
    pairOnce: 'Solo la prima volta. Tieni pronto l’orologio.', paired: '{w} associato', running: 'Partita in corso', runningHow: 'Al prossimo punto il punteggio torna da solo', toScore: 'Vedi punteggio',
    start: 'Inizia la partita', startHow: 'Iniziala in Padel Punto sull’orologio. Il punteggio appare qui da solo.', btTitle: 'Attiva il Bluetooth',
    btHow: 'Senza Bluetooth l’orologio non trova il panel', btOff: 'Bluetooth disattivato', permOff: 'Manca l’autorizzazione', designs: 'Design',
    active: 'Attivo', watch: 'Orologio', none: 'Nessuno', on: 'Collegato', off: 'Si collega appena c’è una partita in corso', info: 'Info', infoSub: 'Aiuto, versione',
    back: 'Indietro', nameHow: 'Nome Bluetooth di questo dispositivo finché Panel è aperto', webHow: 'Guide, aiuto e feedback',
    private: 'Niente internet, nessun account', privateHow: 'Il punteggio va solo dall’orologio a questo dispositivo',
    pin: 'Blocca la schermata', pinHow: 'Così nessuno chiude Panel per sbaglio', pinned: 'Bloccata: Panel resta aperto finché non la sblocchi qui', pinDo: 'Blocca', unpin: 'Sblocca', fonts: 'Caratteri',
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
    home: 'Accueil', forget: 'Dissocier', forgetSure: 'Vraiment dissocier ?', pair: 'Associer la montre',
    again: 'Recommencer', cancel: 'Annuler', yes: 'Oui', no: 'Non',
    permTitle: 'Autoriser le Bluetooth', permHow: 'Sans l’autorisation Bluetooth, la montre ne trouve pas le panel', permAsk: 'Autoriser', update: 'Mettez Panel à jour',
    pairOnce: 'Une seule fois. Gardez votre montre à portée de main.', paired: '{w} associée',
    running: 'Match en cours', runningHow: 'Au prochain point, le score revient tout seul', toScore: 'Voir le score', start: 'Lancer un match',
    startHow: 'Lancez-le dans Padel Punto sur la montre. Le score s’affiche ici tout seul.', btTitle: 'Activer le Bluetooth',
    btHow: 'Sans Bluetooth, la montre ne trouve pas le panel', btOff: 'Bluetooth désactivé', permOff: 'Autorisation manquante', designs: 'Design',
    active: 'Actif', watch: 'Montre', none: 'Aucune', on: 'Connectée', off: 'Se connecte dès qu’un match est en cours', info: 'Infos', infoSub: 'Aide, version', back: 'Retour',
    nameHow: 'Nom Bluetooth de cet appareil tant que Panel est ouvert', webHow: 'Guides, aide et avis', private: 'Sans internet, sans compte',
    privateHow: 'Le score va uniquement de la montre à cet appareil', pin: 'Épingler l’écran',
    pinHow: 'Ainsi, personne ne ferme Panel par erreur', pinned: 'Épinglé : Panel reste ouvert jusqu’à ce que vous le libériez ici', pinDo: 'Épingler', unpin: 'Libérer', fonts: 'Polices',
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
const EVENTS = ['point', 'game', 'set', 'match', 'switch', 'undo', 'sync', 'end', 'leave']
// The watch allows 8 characters; a longer name is cut.
const NAME_MAX = 24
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

// What the start screen says: only the one next step. look: the color of the dot, button: the text
// of the big button or '' when there is nothing to tap here. The watch connects only while a match
// is open on it, so a paired watch that is not connected is the normal case before a match.
// running: a match is going on (the start screen was opened from the bar).
function homeStep(allowed, on, p, running) {
  if (!allowed) return { look: 'warn', status: t('permOff'), title: t('permTitle'), how: t('permHow'), button: t('permAsk') }
  if (!on) return { look: 'warn', status: t('btOff'), title: t('btTitle'), how: t('btHow'), button: '' }
  if (!p.watch) return { look: '', status: t('noWatch'), title: t('pair'), how: t('pairOnce'), button: t('pair') }
  const status = t(p.connected ? 'watchOn' : 'paired', { w: p.watch })
  if (running) return { look: 'on', status, title: t('running'), how: t('runningHow'), button: t('toScore') }
  return { look: 'on', status, title: t('start'), how: t('startHow'), button: '' }
}

const matchRunning = () => startedAt !== null && endedAt === null && panel.connected

function renderHome() {
  // The app can call before the page is built; it sends everything again once the page has loaded.
  if (!document.getElementById('ppHome')) return
  const set = (id, text) => (document.getElementById(id).textContent = text)
  const show = (id, on) => (document.getElementById(id).style.display = on ? '' : 'none')
  const step = homeStep(permission, bluetooth, panel, matchRunning())
  document.getElementById('ppHomeDot').className = step.look
  set('ppHomeStatus', step.status)
  set('ppHomeTitle', step.title)
  set('ppHomeHow', step.how)
  set('ppHomePair', step.button)
  show('ppHomePair', step.button)
  set('ppMenuWatch', panel.watch || t('none'))
  // the view "Uhr"
  set('ppViewWatch', panel.watch || t('noWatch'))
  set('ppViewWatchHow', panel.watch ? t(panel.connected ? 'on' : 'off') : t('pairOnce'))
  set('ppViewCode', panel.code ? 'PPP-' + panel.code : 'PPP')
  set('ppViewPair', t(permission ? 'pair' : 'permAsk'))
  show('ppViewPair', !panel.watch || !permission)
  show('ppViewForget', panel.watch)
  // the view "Info"
  set('ppPinHow', t(pinned ? 'pinned' : 'pinHow'))
  set('ppPin', t(pinned ? 'unpin' : 'pinDo'))
}

// The views behind the three buttons of the start screen: 'design', 'watch' or 'info'.
function openView(name) {
  document.querySelectorAll('.ppView').forEach((el) => el.classList.toggle('on', el.dataset.view === name))
}

// Closes an open view; true if there was one. The app asks this for the Back key of Android.
function closeView() {
  const open = document.body.classList.contains('pp-home') && !!document.querySelector('.ppView.on')
  openView('')
  return open
}

// ---- drawing ----

function draw(s) {
  const prev = shown
  shown = s
  // The next point ends an announcement that is still running ("GAME" must not cover the new score);
  // render() starts it again if this message has won something itself.
  for (const el of document.querySelectorAll('.go, .win, .flash')) el.classList.remove('go', 'win', 'flash')
  render(s, prev)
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
  #ppBar button { flex: none; min-height: 48px; }
  #ppPair button.main { background: var(--lime); color: var(--ink); }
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

  /* Start screen: tiles, the design as a picture. --f is the unit for text and symbols, larger on phones. */
  #ppHome { --f: var(--u); --soft: #b3bac1; position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 7; display: none;
    padding: calc(5 * var(--u)) 4vw; background: var(--ink); }
  @media (max-height: 500px) { #ppHome { --f: calc(1.2 * var(--u)); } }
  body.pp-home #ppHome { display: block; }
  body.pp-home #ppCorner, body.pp-home #ppBar { display: none; }
  #ppHome button { margin: 0; border: 0; background: none; color: var(--white); font-family: Barlow; }
  #ppHome button:active { opacity: .7; }
  #ppHome svg { flex: none; width: calc(6 * var(--f)); height: calc(6 * var(--f)); fill: none; stroke: var(--lime); stroke-width: 2;
    stroke-linecap: round; stroke-linejoin: round; }
  .ppBoard { height: 100%; display: flex; }
  .ppLeft { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; padding: calc(5 * var(--u)) 3vw;
    border-radius: calc(4 * var(--u)); background: var(--card); }
  .ppBrand { flex: none; display: flex; align-items: center; }
  .ppBrand img { height: calc(12 * var(--u)); margin-right: 1vw; }
  .ppBrand .wordmark { font-size: calc(4.9 * var(--u)); }
  .ppSay { flex: none; }
  .ppState { display: flex; align-items: center; font: 600 calc(3.8 * var(--f))/1.1 Barlow; color: var(--soft); }
  #ppHomeDot { flex: none; width: calc(2.4 * var(--f)); height: calc(2.4 * var(--f)); margin-right: 1vw; border-radius: 50%; background: var(--muted); }
  #ppHomeDot.warn { background: #ffa24c; }
  #ppHomeDot.on { background: var(--t0); }
  .ppTitle { margin-top: calc(2.4 * var(--u)); font: 800 calc(10.5 * var(--f))/1 Barlow; }
  #ppHomeHow { margin-top: calc(2 * var(--u)); font: 600 calc(4.3 * var(--f))/1.3 Barlow; color: var(--soft); }
  #ppHome #ppHomePair { margin-top: calc(3.4 * var(--u)); min-height: 48px; height: calc(13 * var(--u)); padding: 0 4vw; border-radius: 99px;
    background: var(--lime); color: var(--ink); font: 800 calc(5.4 * var(--f))/1 Barlow; }
  .ppMenu { flex: none; width: 44vw; margin-left: 1.8vw; display: flex; flex-direction: column; }
  #ppHome .ppMenu button { min-width: 0; display: flex; align-items: center; padding: 0 1.8vw; border-radius: calc(4 * var(--u)); background: var(--card); text-align: left; }
  #ppHome .ppMenu .ppBig { flex: 1; min-height: 0; flex-direction: column; align-items: stretch; padding: calc(2.4 * var(--u)) 1.8vw; }
  .ppBig img { flex: 1; min-height: 0; width: 100%; object-fit: contain; }
  .ppBig div { flex: none; display: flex; align-items: center; margin-top: calc(2 * var(--u)); }
  .ppTwo { flex: none; display: flex; height: calc(23 * var(--u)); margin-top: calc(3 * var(--u)); }
  .ppTwo button { flex: 1 1 0; }
  #ppHome .ppTwo button + button { margin-left: 1.8vw; }
  .ppMenu svg { margin-right: 1.4vw; }
  .ppMenu span { min-width: 0; }
  .ppMenu b { display: block; font: 800 calc(4.6 * var(--f))/1.1 Barlow; }
  .ppMenu small { display: block; font: 600 calc(3.4 * var(--f))/1.2 Barlow; color: var(--soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .ppView { position: absolute; top: 0; right: 0; bottom: 0; left: 0; z-index: 1; display: none; flex-direction: column; padding: calc(4 * var(--u)) 5vw;
    background: var(--ink); }
  .ppView.on { display: flex; }
  .ppHead { flex: none; display: flex; align-items: center; margin-bottom: calc(3 * var(--u)); font: 800 calc(7 * var(--f))/1 Barlow; }
  #ppHome .ppBack { display: flex; align-items: center; min-height: 48px; height: calc(12 * var(--u)); margin-right: 2.4vw; padding: 0 2.6vw 0 1.6vw;
    border-radius: 99px; background: var(--tile); font: 800 calc(4.2 * var(--f))/1 Barlow; }
  #ppHome .ppBack svg { margin-right: .6vw; stroke: var(--white); }
  .ppBody { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
  .ppPicks { display: flex; flex-wrap: wrap; justify-content: center; width: calc(134 * var(--u)); margin: calc(-1 * var(--u)) auto; } /* three in a row */
  #ppHome .ppPicks button { width: calc(42 * var(--u)); margin: calc(1 * var(--u)); padding: calc(1.2 * var(--u)); border: calc(.7 * var(--u)) solid var(--tile); border-radius: calc(3 * var(--u)); background: var(--card); }
  #ppHome .ppPicks button.on { border-color: var(--lime); }
  .ppPicks img { display: block; width: 100%; border-radius: calc(1.6 * var(--u)); }
  .ppPicks span { display: flex; align-items: center; justify-content: space-between; min-height: calc(7.6 * var(--u)); padding: 0 .8vw; font: 800 calc(4.2 * var(--f))/1 Barlow; }
  .ppPicks em { font: 600 calc(3.4 * var(--f))/1 Barlow; color: var(--lime); }
  .ppLine { flex: none; display: flex; align-items: center; min-height: calc(17 * var(--u)); padding: calc(2 * var(--u)) 2.4vw; border-radius: calc(3 * var(--u)); background: var(--card); }
  .ppLine + .ppLine { margin-top: calc(2.4 * var(--u)); }
  .ppLine svg { margin-right: 2vw; }
  .ppLine div { flex: 1; min-width: 0; }
  .ppLine b { display: block; font: 800 calc(4.8 * var(--f))/1.15 Barlow; }
  .ppLine span { display: block; font: 600 calc(3.5 * var(--f))/1.25 Barlow; color: var(--soft); }
  #ppHome .ppLine button { flex: none; min-height: 48px; height: calc(11 * var(--u)); margin-left: 2vw; padding: 0 2.4vw; border-radius: 99px; background: var(--tile);
    font: 800 calc(4 * var(--f))/1 Barlow; }
  #ppHome .ppLine button.main { background: var(--lime); color: var(--ink); }
  #ppHome .ppLine button.warn { background: #e5484d; }
  .ppSmall { flex: none; margin-top: calc(2.6 * var(--u)); font: 600 calc(3 * var(--f))/1.3 Barlow; color: var(--soft); }
`

// Symbols of the start screen (24 × 24, drawn as lines)
const ICONS = {
  design: 'M3 5h18v12H3zM12 5v12M9 21h6',
  watch: 'M7 7h10v10H7zM9 7V3h6v4M9 17v4h6v-4',
  tablet: 'M3 5h18v14H3zM10 16h4',
  info: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5M12 7.6v.1',
  web: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  pin: 'M9 3h6l-1 7 4 4H6l4-4zM12 14v7',
}

function controls() {
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.appendChild(style)
  const here = location.pathname.split('/').pop()
  const icon = (path) => `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`
  const line = (path, title, how) => `<div class="ppLine">${icon(path)}<div><b>${title}</b><span>${how}</span></div></div>`
  const view = (name, title, body) => `<div class="ppView" data-view="${name}">
      <div class="ppHead"><button class="ppBack">${icon('M15 5l-7 7 7 7')}${t('back')}</button>${title}</div>
      <div class="ppBody">${body}</div>
    </div>`
  const preview = (file) => 'previews/' + file.replace('.html', '.png')
  const picks = DESIGNS.map(
    (d) => `<button data-design="${d.file}" class="${d.file === here ? 'on' : ''}"><img src="${preview(d.file)}" alt="">
      <span>${d.name}${d.file === here ? `<em>${t('active')}</em>` : ''}</span></button>`,
  ).join('')
  const version = window.Panel && Panel.version ? Panel.version() : ''
  const wrap = document.createElement('div')
  wrap.innerHTML = `
    <div id="ppCorner"><span id="ppDot"></span><span id="ppCode"></span><span id="ppUpdate"></span></div>
    <div id="ppBar">
      <div class="info"><b id="ppWatch"></b><span id="ppStatus"></span></div>
      <button id="ppHomeBtn">${t('home')}</button>
    </div>
    <div id="ppHome">
      <div class="ppBoard">
        <div class="ppLeft">
          <div class="ppBrand"><img src="logo.svg" alt=""><div class="wordmark">Padel <b>Punto</b> Panel</div></div>
          <div class="ppSay">
            <div class="ppState"><i id="ppHomeDot"></i><span id="ppHomeStatus"></span></div>
            <div class="ppTitle" id="ppHomeTitle"></div>
            <div id="ppHomeHow"></div>
            <button id="ppHomePair"></button>
          </div>
        </div>
        <div class="ppMenu">
          <button class="ppBig" data-open="design"><img src="${preview(here)}" alt="">
            <div>${icon(ICONS.design)}<span><b>${t('designs')}</b><small>${DESIGNS.find((d) => d.file === here).name}</small></span></div></button>
          <div class="ppTwo">
            <button data-open="watch">${icon(ICONS.watch)}<span><b>${t('watch')}</b><small id="ppMenuWatch"></small></span></button>
            <button data-open="info">${icon(ICONS.info)}<span><b>${t('info')}</b><small>${t('infoSub')}</small></span></button>
          </div>
        </div>
      </div>
      ${view('design', t('designs'), `<div class="ppPicks">${picks}</div>`)}
      ${view('watch', t('watch'), `<div class="ppLine">${icon(ICONS.watch)}<div><b id="ppViewWatch"></b><span id="ppViewWatchHow"></span></div>
          <button class="main" id="ppViewPair"></button><button id="ppViewForget">${t('forget')}</button></div>
        <div class="ppLine">${icon(ICONS.tablet)}<div><b id="ppViewCode"></b><span>${t('nameHow')}</span></div></div>
        <div class="ppSmall" id="ppViewStatus"></div>`)}
      ${view('info', t('info'), `${line(ICONS.web, 'padelpunto.github.io', t('webHow'))}${line(ICONS.lock, t('private'), t('privateHow'))}
        <div class="ppLine">${icon(ICONS.pin)}<div><b>${t('pin')}</b><span id="ppPinHow"></span></div><button id="ppPin"></button></div>
        <div class="ppSmall">${version ? `Version ${version} · ` : ''}Open Source, GPL-3.0 · ${t('fonts')}: Barlow Condensed (OFL), Ubuntu (UFL)</div>`)}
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
    // the start screen has its own buttons
    if (document.body.classList.contains('pp-home')) return
    if (e.target.closest('#ppBar, #ppPair')) return
    if (bar.classList.contains('on')) {
      bar.classList.remove('on')
      clearTimeout(hide)
    } else showBar()
  })
  const pair = (e) => {
    e.stopPropagation()
    bar.classList.remove('on')
    closeView()
    if (!window.Panel) return
    if (permission) Panel.startPairing()
    else Panel.askPermission()
  }
  document.getElementById('ppPairAgain').addEventListener('click', pair)
  document.getElementById('ppPairCancel').addEventListener('click', (e) => {
    e.stopPropagation()
    if (window.Panel) Panel.cancelPairing()
  })
  // the big button: back to the score during a match, else pairing or the permission
  document.getElementById('ppHomePair').addEventListener('click', (e) => {
    if (!permission || !bluetooth || !panel.watch || !matchRunning()) return pair(e)
    e.stopPropagation()
    if (window.renderTime) renderTime(nowTime()) // it stood still behind the start screen
    document.body.classList.remove('pp-home')
  })
  document.getElementById('ppViewPair').addEventListener('click', pair)
  const answer = (ok) => (e) => {
    e.stopPropagation()
    if (window.Panel) Panel.confirmPairing(ok)
  }
  document.getElementById('ppPairYes').addEventListener('click', answer(true))
  document.getElementById('ppPairNo').addEventListener('click', answer(false))
  // "Entkoppeln" asks once more: the first tap turns it into "Wirklich?" for a few seconds.
  const forget = document.getElementById('ppViewForget')
  let sure = null
  const calm = () => {
    clearTimeout(sure)
    sure = null
    forget.textContent = t('forget')
    forget.classList.remove('warn')
  }
  forget.addEventListener('click', () => {
    if (!sure) {
      forget.textContent = t('forgetSure')
      forget.classList.add('warn')
      sure = setTimeout(calm, 3000)
      return
    }
    calm()
    if (window.Panel) Panel.forgetWatch()
  })
  document.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', () => openView(el.dataset.open)))
  document.querySelectorAll('.ppBack').forEach((el) => el.addEventListener('click', closeView))
  document.getElementById('ppHomeBtn').addEventListener('click', (e) => {
    e.stopPropagation()
    bar.classList.remove('on')
    goHome()
  })
  // Android asks once more before it pins the screen
  document.getElementById('ppPin').addEventListener('click', () => {
    if (window.Panel) Panel.pinScreen(!pinned)
  })
  const useDesign = (file) => {
    if (file === here) return closeView()
    try {
      localStorage.setItem('design', file)
    } catch (e) {}
    location.replace(file)
  }
  document.querySelectorAll('[data-design]').forEach((el) => el.addEventListener('click', () => useDesign(el.dataset.design)))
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
