// Draws the LED designs (band.html, board.html, duel.html). All have the rows #r0 and #r1 and the box .mid,
// which shows the match time, or the hint in lime while there is one; #duel and #past only in duel.html.
const midText = document.getElementById('mid')
let winTimer = null

function renderTime(time) {
  if (!document.body.classList.contains('hinting')) setText(midText, time)
}

function render(s) {
  const setsWon = (i) => s.sets.filter((g) => g[i] > g[1 - i]).length
  s.teams.forEach((team, i) => {
    const row = document.getElementById('r' + i)
    document.body.style.setProperty('--c' + i, team.color)
    row.classList.toggle('serving', s.serve === i && !s.over)
    row.classList.toggle('lost', !!s.won && setsWon(i) < setsWon(1 - i))
    const sets = row.querySelector('.sets')
    if (sets) setCells(sets, s.sets, i)
    const name = row.querySelector('.name')
    setText(name, team.name)
    fit(name)
    const games = row.querySelector('.games span')
    if (games) bump(games, s.won ? '' : s.games[i])
    bump(row.querySelector('.points span'), s.won ? setsWon(i) : s.points[i])
    if (s.win === i) replay(row, 'win')
  })
  const duel = document.getElementById('duel')
  if (duel) {
    duel.style.display = s.won ? 'none' : ''
    setText(duel.children[0], s.games[0])
    setText(duel.children[2], s.games[1])
    setText(document.getElementById('past'), s.sets.map((g) => g.join(':')).join('  '))
  }
  clearTimeout(winTimer)
  renderMid(s, true)
  if (s.win !== null) winTimer = setTimeout(() => renderMid(s, false), ANNOUNCE_MS)
}

// The middle box: what was just won (announce), else the hint of the watch, else the time.
function renderMid(s, announce) {
  const [word, team] = midWord(s, announce)
  document.body.classList.toggle('hinting', !!word)
  document.body.classList.toggle('switch', !!word && word === t('switch'))
  setText(midText, word ? word + (team >= 0 ? ' · ' + s.teams[team].name : '') : announce ? s.time : DEMO ? matchTime() : nowTime())
  document.body.classList.toggle('long', midText.textContent.length > 14)
}
// the names are measured, so once more when the fonts are there
document.fonts.ready.then(() => shown && render(shown))
