/** El paisaje de la ventana, pintado a pinceladas. El cielo y el lago quedan transparentes: los dibuja night.ts. */
import { random } from './builder'
import { canvas } from './paper'

const W = 1024
const H = 1280
type Ctx = CanvasRenderingContext2D
type Rnd = () => number

/** Una capa con su forma; las pinceladas de encima quedan recortadas a esa forma. */
const layer = (shape: (ctx: Ctx) => void, paint: (ctx: Ctx) => void) => {
  const [el, ctx] = canvas(W, H)
  shape(ctx)
  ctx.globalCompositeOperation = 'source-atop'
  paint(ctx)
  return el
}

const ridge = (seed: number, base: number, tall: number, rough: number) => {
  const rnd = random(seed)
  const waves = Array.from({ length: 9 }, (_, i) => ({ f: (0.0032 + rnd() * 0.003) * 1.62 ** i, a: 0.56 ** i, p: rnd() * 7 }))
  return (x: number) => {
    let n = 0
    waves.forEach(({ f, a, p }, i) => (n += (i < 3 ? Math.sin(x * f + p) : (Math.abs(Math.sin(x * f + p)) - 0.5) * rough) * a))
    return base - n * tall
  }
}

const fillBelow = (ctx: Ctx, top: (x: number) => number, bottom: number, color: string) => {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, bottom)
  for (let x = 0; x <= W; x += 3) ctx.lineTo(x, top(x))
  ctx.lineTo(W, bottom)
  ctx.fill()
}

const mountains = (rnd: Rnd) => {
  const top = ridge(41, 672, 150, 1.05)
  return layer((ctx) => fillBelow(ctx, top, 905, '#2c385c'), (ctx) => {
    // Pinceladas que bajan por la ladera; cerca de la cumbre son de nieve.
    for (let i = 0; i < 5200; i++) {
      const x = rnd() * W
      const y0 = top(x)
      const depth = rnd() ** 1.5 * 250
      const slope = Math.sign(top(x + 6) - top(x - 6)) || 1
      const snow = depth < 26 + 70 * rnd() && y0 < 720
      const lit = slope > 0
      ctx.strokeStyle = snow ? `rgba(${lit ? '206,218,240' : '120,138,180'},${0.2 + rnd() * 0.5})` : `rgba(${lit ? '78,94,138' : '20,26,46'},${0.1 + rnd() * 0.3})`
      ctx.lineWidth = 1 + rnd() * 3.4
      ctx.beginPath()
      ctx.moveTo(x, y0 + depth)
      ctx.lineTo(x + slope * (6 + rnd() * 14), y0 + depth + 8 + rnd() * 20)
      ctx.stroke()
    }
    const mist = ctx.createLinearGradient(0, 790, 0, 905)
    mist.addColorStop(0, 'rgba(96,112,158,0)')
    mist.addColorStop(1, 'rgba(96,112,158,.6)')
    ctx.fillStyle = mist
    ctx.fillRect(0, 780, W, 130)
  })
}

const pine = (ctx: Ctx, rnd: Rnd, x: number, base: number, h: number, dark: string, light: string) => {
  ctx.lineCap = 'round'
  ctx.strokeStyle = dark
  ctx.lineWidth = Math.max(1, h * 0.022)
  ctx.beginPath()
  ctx.moveTo(x, base)
  ctx.lineTo(x, base - h)
  ctx.stroke()
  const rows = Math.round(10 + h / 9)
  for (let i = 0; i < rows; i++) {
    const t = i / rows
    const y = base - h * (0.08 + 0.92 * (1 - t) ** 1.02)
    const reach = h * 0.25 * (0.08 + t) * (0.75 + rnd() * 0.45)
    for (const side of [-1, 1]) {
      const n = Math.max(3, Math.round(reach / 3))
      for (let k = 0; k < n; k++) {
        const u = (k + rnd()) / n
        const bx = x + side * reach * u
        const by = y + reach * 0.34 * u
        ctx.strokeStyle = rnd() < 0.2 && side > 0 ? light : dark
        ctx.lineWidth = Math.max(0.8, h * 0.009)
        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.lineTo(bx + side * h * 0.018, by + h * (0.02 + rnd() * 0.022))
        ctx.stroke()
      }
    }
  }
}

const forest = (rnd: Rnd) => {
  const [el, ctx] = canvas(W, H)
  const top = ridge(77, 872, 24, 0.5)
  fillBelow(ctx, top, 925, '#141d30')
  for (let row = 0; row < 3; row++) {
    for (let x = -10; x < W + 10; x += 9 + rnd() * 9) pine(ctx, rnd, x, top(x) + 12 + row * 14, 30 + rnd() * 30, ['#1c2841', '#162136', '#101828'][row], '#33456a')
  }
  // Orilla con niebla baja.
  const mist = ctx.createLinearGradient(0, 890, 0, 930)
  mist.addColorStop(0, 'rgba(120,140,185,0)')
  mist.addColorStop(1, 'rgba(120,140,185,.3)')
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = mist
  ctx.fillRect(0, 885, W, 50)
  return el
}

const meadow = (rnd: Rnd) => {
  const top = ridge(9, 1115, 26, 0.35)
  const el = layer((ctx) => fillBelow(ctx, top, H, '#0e1a1c'), (ctx) => {
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * W
      const y = top(x) + rnd() * 200
      ctx.fillStyle = `rgba(${rnd() > 0.5 ? '40,66,58' : '6,12,16'},${0.08 + rnd() * 0.2})`
      ctx.beginPath()
      ctx.ellipse(x, y, 6 + rnd() * 24, 2 + rnd() * 6, -0.1, 0, 7)
      ctx.fill()
    }
  })
  const ctx = el.getContext('2d')!
  // Pasto, hoja por hoja, y algunas flores.
  for (let i = 0; i < 3400; i++) {
    const x = rnd() * W
    const y = top(x) + rnd() ** 1.4 * 185
    const near = (y - 1080) / 200
    const h = 12 + near * 46 * rnd()
    const lean = (rnd() - 0.5) * h * 0.7
    ctx.strokeStyle = ['#1b302e', '#27443c', '#12211f', '#3a5a4a'][Math.floor(rnd() * 4)]
    ctx.lineWidth = 1 + near * 1.6
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + lean * 0.2, y - h * 0.6, x + lean, y - h)
    ctx.stroke()
    if (rnd() < 0.045) {
      ctx.fillStyle = ['#b9a8d8', '#d8c7a0', '#c98a98'][Math.floor(rnd() * 3)]
      for (let p = 0; p < 5; p++) {
        ctx.beginPath()
        ctx.arc(x + lean + Math.cos(p * 1.26) * 3.2, y - h + Math.sin(p * 1.26) * 3.2, 2.4, 0, 7)
        ctx.fill()
      }
    }
  }
  for (const [x, base, h] of [[70, 1190, 520], [-10, 1230, 640], [178, 1200, 330], [960, 1200, 470], [1035, 1240, 590], [862, 1180, 250]]) {
    pine(ctx, rnd, x, base, h, '#0b1519', '#24413f')
  }
  return el
}

export const landscapeCanvas = () => {
  const [el, ctx] = canvas(W, H)
  const rnd = random(2027)
  for (const part of [mountains(rnd), forest(rnd), meadow(rnd)]) ctx.drawImage(part, 0, 0)
  return el
}
