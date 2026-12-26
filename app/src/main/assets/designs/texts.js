// The words of the scoreboard and the start screen in the languages of Padel Punto, and the choice of
// the language: t('deuce') gives the text.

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
