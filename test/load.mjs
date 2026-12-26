// Loads the scripts of designs/ as the tablet's WebView does, but without a page: the functions that turn
// a message of the watch into what the scoreboard shows (toState, ballWord, t …) can then be
// called from a test. lang = the tablet's language (navigator.language), search = the address
// part after "?".
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const DESIGNS = new URL('../app/src/main/assets/designs/', import.meta.url)
// The scripts every design loads, in its order (checked in panel.test.mjs), and their whole text.
export const SCRIPTS = ['texts.js', 'score.js', 'home.js', 'panel.js']
export const pageSource = () => SCRIPTS.map((f) => readFileSync(new URL(f, DESIGNS), 'utf8')).join('\n')

export function loadPanel(lang = 'de', search = '') {
  const store = () => {
    const kept = new Map()
    return {
      getItem: (k) => (kept.has(k) ? kept.get(k) : null),
      setItem: (k, v) => kept.set(k, String(v)),
      removeItem: (k) => kept.delete(k),
    }
  }
  const ctx = vm.createContext({
    location: { search, pathname: '/designs/arena.html' },
    navigator: { language: lang },
    sessionStorage: store(),
    localStorage: store(),
    setInterval: () => 0,
    setTimeout: () => 0,
    clearTimeout: () => {},
    addEventListener: () => {},
    document: { getElementById: () => null, querySelectorAll: () => [], createElement: () => ({}), head: { appendChild: () => {} } },
  })
  ctx.window = ctx
  for (const f of SCRIPTS) vm.runInContext(readFileSync(new URL(f, DESIGNS), 'utf8'), ctx, { filename: f })
  // const and let of the page are not properties of the context; hand out the ones tests need
  ctx.TEXTS = vm.runInContext('TEXTS', ctx)
  ctx.LANG = vm.runInContext('LANG', ctx)
  return ctx
}

// Arrays made inside the page belong to its own world; a copy compares with deepEqual.
export const plain = (x) => JSON.parse(JSON.stringify(x))
