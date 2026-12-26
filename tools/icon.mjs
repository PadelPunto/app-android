// Draws the app icon: racket and ball of the logo in front of a tablet.
// Usage: node tools/icon.mjs   (writes app/src/main/res/mipmap-*/ic_launcher*.png)
// Android adaptive icon: 108 units wide, launchers cut out the middle 72, and only the circle of 66 is
// always visible. The background is ic_launcher_background in res/values/colors.xml, the same INK as here.
import { readFileSync, writeFileSync } from 'node:fs'
import { DESIGNS, openBrowser, wait } from './browser.mjs'

const RES = new URL('../app/src/main/res/', import.meta.url)
const INK = '#0e1012', TILE = '#1b1f23', WHITE = '#f0f3f5'
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }

const logo = readFileSync(new URL('logo.svg', DESIGNS), 'utf8')
const defs = logo.match(/<defs>([\s\S]*?)<\/defs>/)[1]
const body = logo.slice(logo.indexOf('</defs>') + 7, logo.lastIndexOf('</svg>'))

// Moved up and a little smaller, so the corners of the tablet stay inside the circle of 66.
const art = `<g transform="translate(54 52.8) scale(.97) translate(-54 -54)">
  <rect x="27" y="40" width="54" height="37" rx="6" fill="${TILE}" stroke="${WHITE}" stroke-width="3"/>
  <use href="#logo-art" x="28" y="25.5" width="54" height="54" filter="url(#edge)"/></g>`
const svg = (viewBox, size, content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}">
  <defs>${defs}<symbol id="logo-art" viewBox="0 0 1000 1000">${body}</symbol>
  <filter id="edge" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feFlood flood-color="${INK}" result="c"/><feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="o"/><feComposite in="c" in2="o" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${content}</svg>`

const page = await openBrowser(432, 432)
await page.cdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
for (const [density, scale] of Object.entries(DENSITIES)) {
  const icons = {
    ic_launcher_foreground: [108 * scale, svg('0 0 108 108', 108 * scale, art)],
    // for places that do not know adaptive icons: the middle 72 as a circle
    ic_launcher: [48 * scale, svg('18 18 72 72', 48 * scale, `<circle cx="54" cy="54" r="36" fill="${INK}"/>${art}`)],
  }
  for (const [name, [size, image]] of Object.entries(icons)) {
    await page.run(`document.documentElement.innerHTML = ${JSON.stringify(`<style>body{margin:0}svg{display:block}</style>${image}`)}`)
    await wait(100)
    const { data } = await page.cdp('Page.captureScreenshot', { clip: { x: 0, y: 0, width: size, height: size, scale: 1 } })
    writeFileSync(new URL(`mipmap-${density}/${name}.png`, RES), Buffer.from(data, 'base64'))
  }
}
await page.close()
