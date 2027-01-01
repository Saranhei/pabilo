/** Papeles dibujados en canvas: etiqueta, banderín, grabado de la cera y sello. */
import { FONTS, SCENTS, type FontId, type LabelId } from '../domain/catalog'
import type { Candle } from '../domain/candle'
import { duration } from '../domain/session'
import { random } from './builder'

const INK = '#2a1512'
const CREAM = '#f4e4c1'
type Ctx = CanvasRenderingContext2D

export const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!]
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** Tinta oscura sobre papel claro y al revés, para que siempre se lea. */
const inkOn = (paper: string) => (luminance(paper) > 0.2 ? INK : CREAM)

export const fontsReady = () =>
  Promise.all(Object.values(FONTS).map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`, 'aáñ¿')))

const wrap = (ctx: Ctx, words: string[], max: number) => {
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (line && ctx.measureText(next).width > max) {
      lines.push(line)
      line = w
    } else line = next
  }
  return [...lines, line]
}

/** Busca el tamaño de letra más grande con el que el texto entra en la caja. */
const fitText = (ctx: Ctx, text: string, font: FontId, cx: number, cy: number, w: number, h: number, max: number) => {
  const f = FONTS[font]
  const leading = font === 'carta' ? 1.55 : 1.06
  const words = text.trim().split(/\s+/)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = max
  let lines: string[] = []
  for (; size > 18; size -= 3) {
    ctx.font = `${f.weight} ${size}px "${f.family}"`
    lines = wrap(ctx, words, w)
    const wide = Math.max(...lines.map((l) => ctx.measureText(l).width))
    if (wide <= w && lines.length * size * leading <= h) break
  }
  lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * size * leading, w))
}

const grain = (ctx: Ctx, w: number, h: number, amount: number, seed = 3) => {
  const rnd = random(seed)
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,240,210,${amount * rnd()})` : `rgba(50,20,10,${amount * rnd()})`
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 7, 1 + rnd() * 1.6)
  }
  const edge = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.66)
  edge.addColorStop(0, 'rgba(60,20,5,0)')
  edge.addColorStop(1, 'rgba(60,20,5,.3)')
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

const torn = (ctx: Ctx, w: number, h: number, m: number) => {
  const rnd = random(17)
  ctx.beginPath()
  const side = (x0: number, y0: number, x1: number, y1: number, rough: number) => {
    const n = 44
    for (let i = 0; i < n; i++) {
      const t = i / n
      const d = (rnd() - 0.5) * rough
      ctx.lineTo(x0 + (x1 - x0) * t + (y0 === y1 ? 0 : d), y0 + (y1 - y0) * t + (y0 === y1 ? d : 0))
    }
  }
  side(m, m, w - m, m, 20)
  side(w - m, m, w - m, h - m, 6)
  side(w - m, h - m, m, h - m, 22)
  side(m, h - m, m, m, 6)
  ctx.closePath()
}

const clipped = (ctx: Ctx, w: number, h: number, m: number, c: number) => {
  ctx.beginPath()
  ctx.moveTo(m + c, m)
  ctx.lineTo(w - m - c, m)
  ctx.arc(w - m, m, c, Math.PI, Math.PI / 2, true)
  ctx.lineTo(w - m, h - m - c)
  ctx.arc(w - m, h - m, c, -Math.PI / 2, -Math.PI, true)
  ctx.lineTo(m + c, h - m)
  ctx.arc(m, h - m, c, 0, -Math.PI / 2, true)
  ctx.lineTo(m, m + c)
  ctx.arc(m, m, c, Math.PI / 2, 0, true)
  ctx.closePath()
}

const branch = (ctx: Ctx, x0: number, y0: number, r: number, from: number, to: number, n: number) => {
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.ellipse(x0, y0, r * 1.52, r, 0, from, to, to < from)
  ctx.stroke()
  for (let i = 1; i <= n; i++) {
    const a = from + ((to - from) * i) / n
    const x = x0 + Math.cos(a) * r * 1.52
    const y = y0 + Math.sin(a) * r
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.atan2(Math.cos(a) * r, -Math.sin(a) * r * 1.52) + (to < from ? Math.PI : 0) + s * 0.75)
      ctx.beginPath()
      ctx.ellipse(19, 0, 19, 7.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
}

const tinyStar = (ctx: Ctx, x: number, y: number, r: number) => {
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const k = i % 2 ? r * 0.28 : r
    const a = (i / 8) * Math.PI * 2
    ctx.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k)
  }
  ctx.fill()
}

const scentLine = (c: Candle) => {
  const names = c.scents.map((s) => SCENTS[s].name.toLowerCase())
  if (names.length === 0) return 'vela de concentración'
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`
}

type Info = { text: string; scents: string; time: string; paper: string; ink: string; font: FontId }
const small = (ctx: Ctx, size: number, text: string, x: number, y: number, max: number) => {
  ctx.font = `400 ${size}px "Averia Serif Libre"`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y, max)
}

const DESIGNS: Record<Exclude<LabelId, 'ninguna'>, (ctx: Ctx, w: number, h: number, i: Info) => void> = {
  kraft: (ctx, w, h, i) => {
    torn(ctx, w, h, 26)
    ctx.fillStyle = i.paper
    ctx.fill()
    grain(ctx, w, h, 0.16)
    ctx.strokeStyle = ctx.fillStyle = i.ink
    ctx.lineWidth = 5
    ctx.setLineDash([26, 15])
    ctx.strokeRect(62, 66, w - 124, h - 132)
    ctx.setLineDash([])
    fitText(ctx, i.text, i.font, w / 2, h * 0.45, w - 190, h * 0.5, 190)
    small(ctx, 42, i.scents, w / 2, h * 0.77, w - 190)
  },
  botica: (ctx, w, h, i) => {
    clipped(ctx, w, h, 16, 58)
    ctx.fillStyle = i.paper
    ctx.fill()
    grain(ctx, w, h, 0.09)
    ctx.strokeStyle = ctx.fillStyle = i.ink
    ctx.lineWidth = 9
    clipped(ctx, w, h, 38, 56)
    ctx.stroke()
    ctx.lineWidth = 3
    clipped(ctx, w, h, 54, 56)
    ctx.stroke()
    fitText(ctx, i.text, i.font, w / 2, h * 0.43, w - 210, h * 0.46, 180)
    ctx.fillRect(w * 0.2, h * 0.7, w * 0.22, 4)
    ctx.fillRect(w * 0.58, h * 0.7, w * 0.22, 4)
    tinyStar(ctx, w / 2, h * 0.702, 22)
    small(ctx, 42, i.scents, w / 2, h * 0.785, w - 240)
    small(ctx, 36, i.time, w / 2, h * 0.86, w - 300)
  },
  fosforo: (ctx, w, h, i) => {
    ctx.fillStyle = i.paper
    ctx.fillRect(14, 14, w - 28, h - 28)
    ctx.save()
    ctx.beginPath()
    ctx.rect(44, 44, w - 88, h - 88)
    ctx.clip()
    ctx.fillStyle = CREAM
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = i.paper
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(w / 2, h * 0.47)
      ctx.lineTo(w / 2 + Math.cos(a) * w, h * 0.47 + Math.sin(a) * w)
      ctx.lineTo(w / 2 + Math.cos(a + 0.143) * w, h * 0.47 + Math.sin(a + 0.143) * w)
      ctx.fill()
    }
    ctx.restore()
    ctx.fillStyle = CREAM
    ctx.strokeStyle = INK
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.ellipse(w / 2, h * 0.45, w * 0.39, h * 0.29, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = INK
    ctx.fillRect(44, h - 176, w - 88, 104)
    ctx.fillStyle = CREAM
    small(ctx, 48, i.scents, w / 2, h - 123, w - 150)
    ctx.fillStyle = INK
    fitText(ctx, i.text, i.font, w / 2, h * 0.455, w * 0.62, h * 0.38, 170)
    grain(ctx, w, h, 0.13)
  },
  noche: (ctx, w, h, i) => {
    ctx.beginPath()
    ctx.moveTo(18, h - 18)
    ctx.lineTo(18, h * 0.42)
    ctx.bezierCurveTo(18, -h * 0.02, w * 0.3, 18, w / 2, 18)
    ctx.bezierCurveTo(w * 0.7, 18, w - 18, -h * 0.02, w - 18, h * 0.42)
    ctx.lineTo(w - 18, h - 18)
    ctx.closePath()
    ctx.fillStyle = i.paper
    ctx.fill()
    ctx.save()
    ctx.clip()
    grain(ctx, w, h, 0.1)
    ctx.restore()
    ctx.strokeStyle = ctx.fillStyle = i.ink
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(w / 2, 142, 64, 0.5, Math.PI * 2 - 0.5)
    ctx.arc(w / 2 + 34, 142, 46, Math.PI * 2 - 0.9, 0.9, true)
    ctx.fill()
    const rnd = random(8)
    for (let k = 0; k < 15; k++) {
      const x = w * (0.1 + 0.8 * rnd())
      const y = h * (0.13 + rnd() * 0.18)
      if (Math.abs(x - w / 2) > 110 && Math.hypot((x - w / 2) / w, (y - h * 0.42) / h) < 0.44) tinyStar(ctx, x, y, 8 + rnd() * 15)
    }
    fitText(ctx, i.text, i.font, w / 2, h * 0.56, w - 170, h * 0.4, 170)
    small(ctx, 42, i.scents, w / 2, h * 0.83, w - 160)
  },
  ovalo: (ctx, w, h, i) => {
    ctx.beginPath()
    ctx.ellipse(w / 2, h / 2, w / 2 - 16, h / 2 - 16, 0, 0, Math.PI * 2)
    ctx.fillStyle = i.paper
    ctx.fill()
    grain(ctx, w, h, 0.09)
    ctx.strokeStyle = ctx.fillStyle = i.ink
    branch(ctx, w / 2, h / 2, h * 0.38, Math.PI * 0.53, Math.PI * 1.38, 15)
    branch(ctx, w / 2, h / 2, h * 0.38, Math.PI * 0.47, -Math.PI * 0.38, 15)
    fitText(ctx, i.text, i.font, w / 2, h * 0.47, w * 0.58, h * 0.4, 150)
    small(ctx, 36, i.scents, w / 2, h * 0.73, w * 0.5)
  },
  cinta: (ctx, w, h, i) => {
    const y0 = h * 0.3
    const y1 = h * 0.7
    ctx.beginPath()
    for (let k = 0; k <= 10; k++) ctx.lineTo(14 + (k % 2) * 18, y0 + ((y1 - y0) * k) / 10)
    for (let k = 10; k >= 0; k--) ctx.lineTo(w - 14 - (k % 2) * 18, y0 + ((y1 - y0) * k) / 10)
    ctx.closePath()
    ctx.fillStyle = i.paper
    ctx.fill()
    grain(ctx, w, h, 0.1)
    ctx.fillStyle = i.ink
    fitText(ctx, i.text, i.font, w / 2, h / 2, w - 130, h * 0.32, 190)
  },
}

export const LABEL_PX = 1024
export const drawLabel = (c: Candle, aspect: number) => {
  const h = Math.round(LABEL_PX / aspect)
  const [el, ctx] = canvas(LABEL_PX, h)
  if (c.label.design === 'ninguna') return el
  DESIGNS[c.label.design](ctx, LABEL_PX, h, {
    text: c.purpose || 'Mi propósito',
    scents: scentLine(c),
    time: `${duration(c.plan.totalMin)} de luz`,
    paper: c.label.color,
    ink: inkOn(c.label.color),
    font: c.label.font,
  })
  return el
}

export const drawFlag = (c: Candle) => {
  const [el, ctx] = canvas(768, 320)
  ctx.beginPath()
  ctx.moveTo(6, 12)
  ctx.lineTo(762, 12)
  ctx.lineTo(700, 160)
  ctx.lineTo(762, 308)
  ctx.lineTo(6, 308)
  ctx.closePath()
  ctx.fillStyle = c.label.color
  ctx.fill()
  grain(ctx, 768, 320, 0.1)
  ctx.strokeStyle = ctx.fillStyle = inkOn(c.label.color)
  ctx.lineWidth = 5
  ctx.strokeRect(-20, 34, 674, 252)
  fitText(ctx, c.purpose || 'Mi propósito', c.label.font, 340, 162, 560, 200, 130)
  return el
}

/** Texto en redondo, para apretar sobre la cera. */
export const drawEngraving = (c: Candle) => {
  const size = 1024
  const [el, ctx] = canvas(size, size)
  const f = FONTS[c.label.font]
  const text = c.purpose || 'Mi propósito'
  const r = 428
  let px = 92
  do {
    ctx.font = `${f.weight} ${px}px "${f.family}"`
    px -= 3
  } while (ctx.measureText(text).width > r * Math.PI * 1.25 && px > 34)
  ctx.translate(size / 2, size / 2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let a = -ctx.measureText(text).width / r / 2
  for (const ch of text) {
    const w = ctx.measureText(ch).width / r
    a += w / 2
    ctx.save()
    // Se lee desde el frente: el texto recorre la parte de abajo del círculo, de izquierda a derecha.
    ctx.rotate(-a)
    ctx.fillStyle = 'rgba(255,245,225,.5)'
    ctx.fillText(ch, 2, r + 4)
    ctx.fillStyle = 'rgba(40,14,8,.72)'
    ctx.fillText(ch, 0, r)
    ctx.restore()
    a += w / 2
  }
  return el
}
