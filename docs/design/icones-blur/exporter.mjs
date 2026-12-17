// Exporte dessins.mjs en PNG (64, 128 et 192 points, fond transparent) dans app/assets/icons/blur/, avec le Chrome du PC.
// Usage (à la racine) : node docs/design/icones-blur/exporter.mjs, puis dans app/ : node scripts/iconAssets.mjs
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DRAWINGS, svgOf } from './dessins.mjs'

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const PORT = 9461
const SIZE = 64
const out = join(import.meta.dirname, '../../../app/assets/icons/blur')
mkdirSync(out, { recursive: true })
const chrome = spawn(CHROME, ['--headless=new', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'icones-'))}`, 'about:blank'])
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let pages
for (let attempt = 0; attempt < 40 && !pages; attempt += 1) {
  await wait(250)
  pages = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((answer) => answer.json()).catch(() => undefined)
}
const socket = new WebSocket(pages.find((page) => page.type === 'page').webSocketDebuggerUrl)
await new Promise((resolve) => socket.addEventListener('open', resolve))
const waiting = new Map()
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data)
  waiting.get(message.id)?.(message.result)
})
let lastId = 0
const send = (method, params = {}) => new Promise((resolve) => {
  waiting.set(++lastId, resolve)
  socket.send(JSON.stringify({ id: lastId, method, params }))
})
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
const { frameTree } = await send('Page.getFrameTree')
for (const id of Object.keys(DRAWINGS)) {
  await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<body style="margin:0;font-size:${SIZE}px;line-height:0">${svgOf(id)}` })
  for (const scale of [1, 2, 3]) {
    await send('Emulation.setDeviceMetricsOverride', { width: SIZE, height: SIZE, deviceScaleFactor: scale, mobile: false })
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(out, `${id}${scale === 1 ? '' : `@${scale}x`}.png`), Buffer.from(data, 'base64'))
  }
}
socket.close()
chrome.kill()
console.log(`${Object.keys(DRAWINGS).length} icônes → ${out}`)
