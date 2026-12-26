// Takes the pictures of the page in headless Chromium: the design previews of the start screen
// (assets/designs/previews) and the bare screens for the README (docs/images/screenshots, as on the
// Galaxy Tab A7: 2000×1200). Afterwards tools/readme_art.py puts them into the tablet frame.
// The previews show a score without a hint, so they need no translation.
// Usage: node tools/screens.mjs   (needs Node 22+ and chromium, or another browser in $CHROMIUM)
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DESIGNS, openBrowser, wait } from './browser.mjs'

const PREVIEWS = fileURLToPath(new URL('previews/', DESIGNS))
const SHOTS = fileURLToPath(new URL('../docs/images/screenshots/', import.meta.url))
const { cdp, run, panel, score, design: open, close } = await openBrowser(1334, 800)

// Opens a design with a connected watch and, if given, a score: what differs from this message.
async function page(design, lang, change) {
  await open(design, lang)
  if (!change) return
  await score({ v: 1, id: 7, e: 'point', w: null, n: ['SMASHERS', 'VIBORAS'], c: [0, 1], p: ['30', '15'], g: [3, 3],
    s: [{ g: [6, 4] }], sv: 0, h: null, t: 1417, r: { m: 'adv', b: 3, gs: 6, d: 'set' }, k: 'a1b2c3d4', ...change })
}
async function shot(file, scale) {
  await wait(900) // the animation of a new score is over
  const { data } = await cdp('Page.captureScreenshot', { clip: { x: 0, y: 0, width: 1333.34, height: 800, scale } })
  writeFileSync(file, Buffer.from(data, 'base64'))
  console.log(file)
}

for (const design of ['band', 'board', 'duel', 'arena', 'court']) {
  await page(design, 'en', {})
  await run("document.getElementById('ppCorner').style.display = 'none'")
  // the previews are shown small: larger LED dots, else they blur into a smooth area
  await run("document.documentElement.style.setProperty('--dot', '13px')")
  // "SET 2" and the like of Arena and Court: the parts with words stay out of the picture
  await run("document.querySelectorAll('.serve span, .heads span, #set, #cap, #past').forEach((el) => (el.style.visibility = 'hidden'))")
  await shot(`${PREVIEWS}${design}.png`, 0.5)
}
const SCREENS = {
  // the match of the watch in the banner (watch-zepp, docs/images/watch/match.png)
  banner: ['board', { e: 'switch', n: ['', ''], p: ['30', '15'], g: [2, 1], sv: 1, t: 2882 }],
  band: ['band', { p: ['40', '40'], h: { k: 'golden' }, t: 3142 }],
  board: ['board', { p: ['40', '30'], g: [4, 3], t: 3222 }],
  duel: ['duel', { p: ['30', '40'], g: [4, 4], sv: 1, t: 3310 }],
  arena: ['arena', { p: ['40', '40'], h: { k: 'golden' }, t: 3142 }],
  court: ['court', { p: ['40', '15'], g: [4, 3], t: 3222 }],
}
for (const [name, [design, change]] of Object.entries(SCREENS)) {
  await page(design, 'en', change)
  await shot(`${SHOTS}${name}.png`, 1.5)
}
await page('board', 'en')
await panel({})
await shot(`${SHOTS}home.png`, 1.5)
await panel({ pairLeft: 41, check: 27 })
await shot(`${SHOTS}check.png`, 1.5)

await close()
