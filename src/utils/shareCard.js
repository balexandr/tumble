import { SHARE_ICONS } from './shareCardIcons'

// Share All as a picture (SHARE_CARD_DESIGN.md): a 1080x1350 PNG with every
// game's tile, today's count and the streak. Drawn on a canvas, no libraries.

export const CARD_W = 1080
export const CARD_H = 1350

const INK = '#1a1a2e'
const MUTED = '#6b7280'
const ORANGE = '#ff6b35'
const GREEN = '#1f8a4c'
const BG = '#fffaf5'
const TILE = '#ffffff'
const TILE_OFF = '#f4f0eb'
const BORDER = '#ece5dc'
const BODY_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif'

// Up to two short lines from a game's share text: the score line without
// "Game #12", then the first detail line that has words or numbers (emoji
// square grids and link lines are dropped).
export function summarizeShare(text) {
  const lines = String(text || '').split('\n').map((s) => s.trim()).filter(Boolean)
  if (lines.length === 0) return []
  const first = lines[0].replace(/^[A-Za-z][A-Za-z ]*?\s#\d+\s*/, '').trim()
  const rest = lines.slice(1).filter((l) => /[A-Za-z0-9]/.test(l) && !/^Play at /i.test(l))
  const out = []
  if (first) out.push(first)
  if (rest.length) out.push(rest[0])
  return out.slice(0, 2)
}

function loadImage(svg) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

async function fontsReady() {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('700 56px Fredoka'), document.fonts.load('600 32px Fredoka')]),
      new Promise((r) => setTimeout(r, 1500)),
    ])
  } catch { /* fall back to system fonts */ }
}

// tiles: [{ id, title, text | null }] in roster order. Resolves a PNG Blob.
export async function drawShareCard({ tiles, dateLabel, streak = 0 }) {
  await fontsReady()
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  const done = tiles.filter((t) => t.text).length

  ctx.fillStyle = BG
  ctx.fillRect(0, 0, CARD_W, CARD_H)

  const pad = 56
  const logo = await loadImage(SHARE_ICONS.logo)
  if (logo) ctx.drawImage(logo, pad, 48, 84, 84)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = ORANGE
  ctx.font = `700 56px Fredoka, ${BODY_FONT}`
  ctx.fillText('NoodleGames', pad + 100, 110)
  ctx.fillStyle = MUTED
  ctx.font = `500 30px ${BODY_FONT}`
  ctx.textAlign = 'right'
  ctx.fillText(dateLabel, CARD_W - pad, 106)
  ctx.textAlign = 'left'

  ctx.fillStyle = INK
  ctx.font = `700 64px Fredoka, ${BODY_FONT}`
  ctx.fillText(`${done} of ${tiles.length} solved`, pad, 224)

  const cols = 3
  const gap = 24
  const tileW = Math.floor((CARD_W - pad * 2 - gap * (cols - 1)) / cols)
  const tileH = 210
  const top = 272
  const icons = await Promise.all(tiles.map((t) => (SHARE_ICONS[t.id] ? loadImage(SHARE_ICONS[t.id]) : null)))

  tiles.forEach((t, i) => {
    const x = pad + (i % cols) * (tileW + gap)
    const y = top + Math.floor(i / cols) * (tileH + gap)
    const played = !!t.text
    roundRect(ctx, x, y, tileW, tileH, 28)
    ctx.fillStyle = played ? TILE : TILE_OFF
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = BORDER
    ctx.stroke()

    if (icons[i]) {
      ctx.globalAlpha = played ? 1 : 0.35
      ctx.drawImage(icons[i], x + 22, y + 22, 64, 64)
      ctx.globalAlpha = 1
    }
    ctx.fillStyle = played ? INK : MUTED
    ctx.font = `600 32px Fredoka, ${BODY_FONT}`
    ctx.fillText(fit(ctx, t.title, tileW - 110 - (played ? 30 : 0)), x + 100, y + 66)

    if (played) {
      ctx.fillStyle = GREEN
      ctx.beginPath()
      ctx.arc(x + tileW - 34, y + 40, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(x + tileW - 41, y + 40)
      ctx.lineTo(x + tileW - 36, y + 46)
      ctx.lineTo(x + tileW - 27, y + 34)
      ctx.stroke()

      const [line1, line2] = summarizeShare(t.text)
      ctx.fillStyle = INK
      ctx.font = `700 30px ${BODY_FONT}`
      if (line1) ctx.fillText(fit(ctx, line1, tileW - 44), x + 22, y + 138)
      ctx.fillStyle = MUTED
      ctx.font = `500 24px ${BODY_FONT}`
      if (line2) ctx.fillText(fit(ctx, line2, tileW - 44), x + 22, y + 178)
    } else {
      ctx.fillStyle = MUTED
      ctx.font = `500 26px ${BODY_FONT}`
      ctx.fillText('Not played yet', x + 22, y + 150)
    }
  })

  const footY = CARD_H - 58
  ctx.fillStyle = ORANGE
  ctx.font = `600 34px Fredoka, ${BODY_FONT}`
  ctx.fillText('Play at noodlegames.co', pad, footY)
  if (streak > 0) {
    ctx.fillStyle = INK
    ctx.textAlign = 'right'
    ctx.fillText(`🔥 ${streak}-day streak`, CARD_W - pad, footY)
    ctx.textAlign = 'left'
  }

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
}
