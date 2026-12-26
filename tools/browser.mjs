// A headless Chromium for the pictures (tools/screens.mjs) and the tests of the designs
// (test/designs.test.mjs), driven over its DevTools protocol, so nothing has to be installed.
// $CHROMIUM names another browser, e.g. google-chrome.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const DESIGNS = new URL('../app/src/main/assets/designs/', import.meta.url)
const BROWSER = process.env.CHROMIUM || 'chromium'
const START_MS = 30000

export const wait = (ms) => new Promise((done) => setTimeout(done, ms))
export const hasBrowser = () => spawnSync(BROWSER, ['--version'], { stdio: 'ignore' }).status === 0

// Opens a browser with one page of the given size. errors collects what the page throws or logs as an error.
export async function openBrowser(width, height) {
  const profile = mkdtempSync(join(tmpdir(), 'panel-browser-'))
  const browser = spawn(
    BROWSER,
    ['--headless=new', '--mute-audio', '--password-store=basic', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
      '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
  const gone = new Promise((done) => browser.on('close', done))
  const quit = async () => {
    browser.kill()
    await gone
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
  }
  try {
    const port = await new Promise((done, fail) => {
      const timer = setTimeout(() => fail(new Error(`${BROWSER} did not start`)), START_MS)
      browser.on('error', fail)
      browser.on('exit', () => fail(new Error(`${BROWSER} ended at the start`)))
      browser.stderr.on('data', (d) => {
        const m = String(d).match(/127\.0\.0\.1:(\d+)/)
        if (!m) return
        clearTimeout(timer)
        done(m[1])
      })
    })
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page')
    const ws = new WebSocket(tab.webSocketDebuggerUrl)
    await new Promise((done) => (ws.onopen = done))

    let id = 0
    const open = new Map()
    const listeners = new Set()
    const errors = []
    ws.onmessage = (message) => {
      const d = JSON.parse(message.data)
      if (d.id) {
        const { done, fail } = open.get(d.id)
        open.delete(d.id)
        if (d.error) fail(new Error(d.error.message))
        else done(d.result)
        return
      }
      if (d.method === 'Runtime.exceptionThrown') {
        const e = d.params.exceptionDetails
        errors.push((e.exception && e.exception.description) || e.text)
      }
      if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.text} ${d.params.entry.url || ''}`)
      listeners.forEach((f) => f(d))
    }
    const cdp = (method, params = {}) =>
      new Promise((done, fail) => {
        open.set(++id, { done, fail })
        ws.send(JSON.stringify({ id, method, params }))
      })
    // Runs an expression in the page and returns its value; an error in it is thrown here.
    const run = async (expression) => {
      const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text)
      return r.result.value
    }
    const resize = (w, h) => cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
    // Calls setPanel() as the app does, with what differs from a tablet that is not paired.
    const panel = (p) =>
      run(`setPanel(${JSON.stringify({ code: '4711', watch: '', connected: false, pairLeft: 0, check: 0, checking: false, ...p })})`)
    const score = (message) => run(`setScore(${JSON.stringify(JSON.stringify(message))})`)
    // Opens a design in a language, with its fonts there and a connected watch.
    const design = async (name, lang) => {
      const loaded = new Promise((done) => {
        const f = (d) => d.method === 'Page.loadEventFired' && (listeners.delete(f), done())
        listeners.add(f)
      })
      const { errorText } = await cdp('Page.navigate', { url: `${DESIGNS.href}${name}.html?lang=${lang}` })
      if (errorText) throw new Error(`${name}: ${errorText}`)
      await loaded
      await run('document.fonts.ready.then(() => { setPermission(true); setBluetooth(true) })')
      await panel({ watch: 'Bip 6', connected: true })
    }
    await Promise.all(['Page', 'Runtime', 'Log'].map((x) => cdp(`${x}.enable`)))
    await resize(width, height)
    const close = () => (ws.close(), quit())
    return { cdp, run, resize, panel, score, design, listeners, errors, close }
  } catch (e) {
    await quit()
    throw e
  }
}
