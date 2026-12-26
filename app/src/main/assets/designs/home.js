// The start screen (until the first score arrives), the bar with "Startseite" and the pairing overlay.
// The styles are in home.css, the state (panel, permission, pinned …) is kept in panel.js.

// The first one is the standard (assets/index.html opens it until another is chosen). The names are
// the same in every language; the files keep theirs, as the tablet remembers the choice by file.
const DESIGNS = [
  { file: 'board.html', name: 'Classic' },
  { file: 'band.html', name: 'Stadium' },
  { file: 'duel.html', name: 'Versus' },
  { file: 'arena.html', name: 'Studio' },
  { file: 'court.html', name: 'Pista' },
]
const CONTROLS_MS = 8000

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
