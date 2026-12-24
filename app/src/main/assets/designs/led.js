// Draws the LED designs (board.html, duel.html). Both have the rows #r0 and #r1 and the box .mid,
// which shows the match time, or the hint in lime while there is one; #duel and #past only in duel.html.
const midText = document.getElementById('mid')

function renderTime(time) {
  if (!document.body.classList.contains('hinting')) midText.textContent = time
}

// A text that is too long gets smaller letters.
function fit(el) {
  el.style.fontSize = ''
  if (el.scrollWidth > el.clientWidth) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) * el.clientWidth * 0.98) / el.scrollWidth + 'px'
}

function render(s) {
  const setsWon = (i) => s.sets.filter((g) => g[i] > g[1 - i]).length
  s.teams.forEach((team, i) => {
    const row = document.getElementById('r' + i)
    document.body.style.setProperty('--c' + i, team.color)
    row.classList.toggle('serving', s.serve === i && !s.over)
    row.classList.toggle('lost', !!s.won && setsWon(i) < setsWon(1 - i))
    const sets = row.querySelector('.sets')
    if (sets) {
      sets.textContent = ''
      s.sets.forEach((g) => {
        const cell = document.createElement('span')
        cell.textContent = g[i]
        if (g[i] > g[1 - i]) cell.className = 'won'
        sets.appendChild(cell)
      })
    }
    const name = row.querySelector('.name')
    name.textContent = team.name
    fit(name)
    const games = row.querySelector('.games span')
    if (games) bump(games, s.won ? '' : s.games[i])
    bump(row.querySelector('.points span'), s.won ? setsWon(i) : s.points[i])
    if (s.win === i) replay(row, 'win')
  })
  const duel = document.getElementById('duel')
  if (duel) {
    duel.style.display = s.won ? 'none' : ''
    duel.children[0].textContent = s.games[0]
    duel.children[2].textContent = s.games[1]
    document.getElementById('past').textContent = s.sets.map((g) => g.join(':')).join('  ')
  }
  // what was just won, else the hint of the watch, else the time
  const word = s.win !== null ? s.winWord : s.hint ? s.hint[0] : ''
  const team = s.win !== null ? s.win : s.hint ? s.hint[1] : -1
  document.body.classList.toggle('hinting', !!word)
  document.body.classList.toggle('switch', !!word && word === t('switch'))
  midText.textContent = word ? word + (team >= 0 ? ' · ' + s.teams[team].name : '') : s.time
  document.body.classList.toggle('long', midText.textContent.length > 14)
}
// the names are measured, so once more when the fonts are there
document.fonts.ready.then(() => shown && render(shown))
