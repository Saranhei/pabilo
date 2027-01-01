/** Telas, papeles y tejidos de la salita, pintados en canvas. Cada dibujo sirve de color y también de relieve. */
import { random } from './builder'
import { canvas } from './paper'

type Ctx = CanvasRenderingContext2D

/** Empapelado viejo: rayas apenas marcadas y ramitos que se repiten. Cierra por los cuatro lados. */
export const wallpaperCanvas = () => {
  const S = 1024
  const [el, ctx] = canvas(S, S)
  ctx.fillStyle = '#8a4b54'
  ctx.fillRect(0, 0, S, S)
  const rnd = random(31)
  for (let x = 0; x < S; x += 128) {
    ctx.fillStyle = 'rgba(60,20,32,.2)'
    ctx.fillRect(x, 0, 64, S)
    ctx.fillStyle = 'rgba(232,190,150,.16)'
    ctx.fillRect(x - 1, 0, 2, S)
    ctx.fillRect(x + 63, 0, 2, S)
  }
  const sprig = (x: number, y: number, flip: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(flip, 1)
    ctx.strokeStyle = 'rgba(216,160,130,.5)'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-5, 48)
    ctx.bezierCurveTo(8, 22, -12, 4, 3, -30)
    ctx.stroke()
    for (let i = 0; i < 6; i++) {
      const t = i / 6
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.translate(Math.sin(t * 5) * 4, 40 - t * 58)
        ctx.rotate(s * (0.9 - t * 0.2))
        ctx.fillStyle = s > 0 ? 'rgba(190,140,112,.46)' : 'rgba(150,98,88,.5)'
        ctx.beginPath()
        ctx.ellipse(0, -11, 4.6, 12, 0, 0, 7)
        ctx.fill()
        ctx.restore()
      }
    }
    for (let p = 0; p < 6; p++) {
      ctx.fillStyle = p % 2 ? 'rgba(226,176,148,.6)' : 'rgba(206,140,124,.6)'
      ctx.beginPath()
      ctx.ellipse(3 + Math.cos(p * 1.047) * 8.5, -38 + Math.sin(p * 1.047) * 8.5, 7.4, 5, p * 1.047, 0, 7)
      ctx.fill()
    }
    ctx.fillStyle = '#7a3b2e'
    ctx.beginPath()
    ctx.arc(3, -38, 4, 0, 7)
    ctx.fill()
    ctx.restore()
  }
  for (let c = 0; c < 8; c++) for (let r = 0; r < 4; r++) sprig(c * 128 + 32, r * 256 + (c % 2 ? 192 : 64), c % 2 ? -1 : 1)
  // Fibras y desgaste.
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,222,190,${rnd() * 0.09})` : `rgba(34,8,14,${rnd() * 0.14})`
    ctx.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 2 + rnd() * 12)
  }
  return el
}

/** Alfombra redonda tejida, en espiral, con guardas. */
export const rugCanvas = () => {
  const S = 1280
  const [el, ctx] = canvas(S, S)
  const rnd = random(13)
  ctx.translate(S / 2, S / 2)
  const R = S / 2
  // Los flecos.
  for (let a = 0; a < 420; a++) {
    const t = (a / 420) * Math.PI * 2 + (rnd() - 0.5) * 0.01
    ctx.strokeStyle = ['#c9a778', '#b58f60', '#dbbd90'][a % 3]
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(Math.cos(t) * R * 0.92, Math.sin(t) * R * 0.92)
    ctx.lineTo(Math.cos(t + (rnd() - 0.5) * 0.03) * R * (0.975 + rnd() * 0.02), Math.sin(t + (rnd() - 0.5) * 0.03) * R * (0.975 + rnd() * 0.02))
    ctx.stroke()
  }
  const color = (r: number, a: number): string => {
    if (r > 0.9) return '#7c2f35'
    if (r > 0.86) return '#d2ab74'
    if (r > 0.72) return Math.abs((((a * 18) / Math.PI) % 2) - 1) * 0.1 + 0.74 > r ? '#c9803f' : '#264b4d'
    if (r > 0.69) return '#d2ab74'
    if (r > 0.5) return '#1f4043'
    if (r > 0.47) return '#a8433f'
    return Math.cos(a * 8) * 0.1 + 0.3 > r ? '#8b3438' : '#2b5352'
  }
  // Puntada por puntada, en vueltas.
  for (let ring = 2; ring < 92; ring++) {
    const r = (ring / 92) * 0.93
    const n = Math.max(8, Math.round(r * 430))
    for (let i = 0; i < n; i++) {
      const a = ((i + (ring % 2) / 2) / n) * Math.PI * 2
      ctx.save()
      ctx.rotate(a)
      ctx.translate(r * R, 0)
      ctx.rotate(0.42)
      ctx.fillStyle = color(r, a)
      ctx.beginPath()
      ctx.ellipse(0, 0, 3.7, 6.2, 0, 0, 7)
      ctx.fill()
      ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,232,200' : '0,0,0'},${rnd() * 0.24})`
      ctx.fill()
      ctx.restore()
    }
  }
  return el
}

/** Carpetita de crochet, calada. */
export const doilyCanvas = () => {
  const S = 1024
  const [el, ctx] = canvas(S, S)
  ctx.translate(S / 2, S / 2)
  ctx.strokeStyle = '#efe2c8'
  ctx.lineCap = 'round'
  const around = (n: number, draw: (i: number) => void) => {
    for (let i = 0; i < n; i++) {
      ctx.save()
      ctx.rotate((i / n) * Math.PI * 2)
      draw(i)
      ctx.restore()
    }
  }
  const knots = (r: number, n: number, size: number) => around(n, () => {
    ctx.fillStyle = '#f5ead4'
    ctx.beginPath()
    ctx.ellipse(r, 0, size, size * 0.72, 0.5, 0, 7)
    ctx.fill()
  })
  for (const r of [26, 74, 86, 170, 182, 292, 304, 398, 410]) {
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, 7)
    ctx.stroke()
    knots(r, Math.round(r / 2.2) + 8, 6.4)
  }
  ctx.lineWidth = 7
  around(12, () => { ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(74, 0); ctx.stroke() })
  around(16, () => {
    ctx.beginPath()
    ctx.moveTo(86, 0)
    ctx.bezierCurveTo(112, -34, 150, -32, 170, 0)
    ctx.bezierCurveTo(150, 32, 112, 34, 86, 0)
    ctx.stroke()
  })
  around(32, () => { ctx.beginPath(); ctx.moveTo(182, 0); ctx.lineTo(237, 22); ctx.lineTo(292, 0); ctx.moveTo(182, 0); ctx.lineTo(237, -22); ctx.lineTo(292, 0); ctx.stroke() })
  around(24, () => {
    for (let p = -2; p <= 2; p++) {
      ctx.beginPath()
      ctx.moveTo(304, 0)
      ctx.quadraticCurveTo(350, p * 15, 398, p * 19)
      ctx.stroke()
    }
  })
  around(30, () => {
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(414, 0, 42, -1.5, 1.5)
    ctx.stroke()
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(414, 0, 24, -1.5, 1.5)
    ctx.stroke()
  })
  return el
}

/** Lino grueso: trama y urdimbre, con alguna hebra más clara. */
export const linenCanvas = (base: string) => {
  const S = 512
  const [el, ctx] = canvas(S, S)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, S, S)
  const rnd = random(3)
  const threads = (horizontal: boolean) => {
    for (let i = 0; i < S; i += 4) {
      const tone = rnd()
      for (let k = (i / 4) % 2 ? 0 : 4; k < S; k += 8) {
        ctx.fillStyle = tone > 0.5 ? `rgba(255,232,206,${0.06 + tone * 0.14})` : `rgba(20,4,10,${0.1 + (1 - tone) * 0.2})`
        if (horizontal) ctx.fillRect(k, i, 5, 3)
        else ctx.fillRect(i, k, 3, 5)
      }
    }
  }
  threads(true)
  threads(false)
  return el
}

/** Relieve de revoque: llanazos en todas direcciones, en grises. Cierra por los cuatro lados. */
export const plasterCanvas = () => {
  const S = 1024
  const [el, ctx] = canvas(S, S)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, S, S)
  const rnd = random(8)
  const stroke = (c: Ctx, x: number, y: number, r: number, a: number, w: number) => {
    c.beginPath()
    c.arc(x, y, r, a, a + w)
    c.stroke()
  }
  for (let i = 0; i < 2600; i++) {
    const r = 20 + rnd() * 90
    const x = rnd() * S
    const y = rnd() * S
    ctx.strokeStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.03 + rnd() * 0.12})` : `rgba(0,0,0,${0.03 + rnd() * 0.12})`
    ctx.lineWidth = 1 + rnd() * 7
    const a = rnd() * 7
    const w = 0.3 + rnd() * 0.9
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -120 && x + ox < S + 120 && y + oy > -120 && y + oy < S + 120) stroke(ctx, x + ox, y + oy, r, a, w)
  }
  return el
}
