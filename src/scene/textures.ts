/** Madera y pared pintadas con código: no se descarga ninguna imagen. */
import * as THREE from 'three'
import { random } from './builder'
import { canvas } from './paper'

export const woodCanvas = (w = 1024, h = 1024, planks = 5, base = [104, 74, 54]) => {
  const [el, ctx] = canvas(w, h)
  const rnd = random(77)
  const ph = h / planks
  for (let p = 0; p < planks; p++) {
    const tone = 0.82 + rnd() * 0.36
    ctx.fillStyle = `rgb(${base.map((c) => Math.round(c * tone)).join(',')})`
    ctx.fillRect(0, p * ph, w, ph)
    const knot = { x: rnd() * w, y: (p + 0.3 + rnd() * 0.4) * ph }
    for (let i = 0; i < 64; i++) {
      const y0 = p * ph + (i / 64) * ph
      ctx.beginPath()
      for (let x = 0; x <= w; x += 16) {
        const d = Math.exp(-(((x - knot.x) / 90) ** 2)) * Math.sign(y0 - knot.y) * 22 * Math.exp(-Math.abs(y0 - knot.y) / 46)
        ctx.lineTo(x, y0 + Math.sin(x * 0.006 + p * 9 + i * 0.05) * 5 + d)
      }
      ctx.strokeStyle = rnd() > 0.45 ? `rgba(24,8,4,${0.08 + rnd() * 0.2})` : `rgba(214,150,100,${rnd() * 0.12})`
      ctx.lineWidth = 0.6 + rnd() * 2
      ctx.stroke()
    }
    // Poros: rayitas cortas a favor de la veta. Son lo que hace que parezca madera y no pintura.
    for (let i = 0; i < 1100; i++) {
      const y = (p + rnd()) * ph
      ctx.fillStyle = rnd() > 0.3 ? `rgba(18,6,2,${0.12 + rnd() * 0.3})` : `rgba(236,180,128,${0.05 + rnd() * 0.12})`
      ctx.fillRect(rnd() * w, y, 5 + rnd() * 34, 0.7 + rnd() * 1.1)
    }
    ctx.fillStyle = 'rgba(12,4,2,.75)'
    ctx.fillRect(0, p * ph, w, 3)
  }
  return el
}

const blot = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

export const wallCanvas = (base = '#5b7264') => {
  const [el, ctx] = canvas(1024, 1024)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 1024, 1024)
  const rnd = random(5)
  for (let i = 0; i < 1500; i++) {
    const r = 14 + rnd() * 90
    const x = rnd() * 1024
    const y = rnd() * 1024
    const a = 0.02 + rnd() * 0.035
    const color = rnd() > 0.5 ? `rgba(150,170,140,${a})` : `rgba(10,22,20,${a * 1.5})`
    // Lo que se sale por un borde entra por el otro: así la pared se repite sin costuras.
    const wrap = (v: number) => (v < r ? [v, v + 1024] : v > 1024 - r ? [v, v - 1024] : [v])
    for (const px of wrap(x)) for (const py of wrap(y)) blot(ctx, px, py, r, color)
  }
  return el
}

export const texture = (el: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Mancha redonda y suave, para el resplandor, el humo y el aroma. */
export const softDot = () => {
  const [el, ctx] = canvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,.42)')
  g.addColorStop(0.7, 'rgba(255,255,255,.1)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return texture(el)
}
