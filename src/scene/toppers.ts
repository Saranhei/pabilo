/** Moldecitos de cera y botánica, modelados con código. Miden más o menos 0,25 de radio. */
import * as THREE from 'three'
import type { BotanicalId, MoldId } from '../domain/catalog'
import { ball, Builder, outline, random, slab, tube } from './builder'

const TAU = Math.PI * 2
const W = '#ffffff' // lo blanco toma el color elegido; los demás colores quedan como están (ver moldMaterial)

const heart = (s: number) => {
  const pts: [number, number][] = []
  for (let i = 0; i < 40; i++) {
    const t = (i / 40) * TAU
    pts.push([
      (16 * Math.sin(t) ** 3) * s,
      (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s,
    ])
  }
  return outline(pts)
}

const star = (n: number, r1: number, r2: number) =>
  outline(Array.from({ length: n * 2 }, (_, i): [number, number] => {
    const r = i % 2 ? r2 : r1
    const a = (i / (n * 2)) * TAU
    return [Math.sin(a) * r, Math.cos(a) * r]
  }))

const petal = () => {
  // Cáscara curva: un pedazo de esfera, con el borde apenas vuelto hacia afuera.
  const g = new THREE.SphereGeometry(1, 12, 10, -0.95, 1.9, 0.35, 1.75)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const k = Math.max(0, y - 0.35) * 0.55
    p.setXYZ(i, p.getX(i) * (1 + k * 0.3), y, p.getZ(i) * (1 + k))
  }
  g.computeVertexNormals()
  return g
}

/** Pétalo de rosa: una hoja que envuelve el centro, más abierta arriba y con el labio doblado. */
const rosePetal = (half: number, r: number, h: number, open: number) => {
  const g = new THREE.PlaneGeometry(1, 1, 12, 10)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2
    const v = p.getY(i) + 0.5
    const lip = Math.max(0, v - 0.72) / 0.28
    const a = u * half * (0.55 + 0.45 * Math.sin(Math.min(1, v * 1.5) * (Math.PI / 2)))
    const radius = r * (0.45 + 0.55 * Math.sqrt(v)) * (1 + 0.14 * u) + open * v * v + lip * lip * (0.018 + open * 0.3)
    const y = h * v * (1 - 0.16 * u * u) - lip * lip * (0.012 + open * 0.16)
    p.setXYZ(i, Math.sin(a) * radius, Math.max(0.002, y), Math.cos(a) * radius)
  }
  g.computeVertexNormals()
  return g
}

/** Rosa: un pimpollo cerrado y capas de pétalos que lo van abrazando. */
const rose = (b: Builder, colors: [string, string], size: number, seed: number, messy: number) => {
  const rnd = random(seed)
  const layers: [count: number, r: number, h: number, open: number][] = [
    [2, 0.1, 0.74, 0], [3, 0.2, 0.76, 0.02], [3, 0.32, 0.74, 0.08], [4, 0.45, 0.66, 0.16], [5, 0.56, 0.5, 0.28],
  ]
  layers.forEach(([n, r, h, open], k) => {
    for (let i = 0; i < n; i++) {
      const wild = 1 + (rnd() - 0.5) * messy
      const g = rosePetal((Math.PI / n) * 1.32, r * size, h * size * wild, open * size * wild)
      const color = new THREE.Color(colors[0]).lerp(new THREE.Color(colors[1]), (k / 4) * 0.75 + rnd() * 0.25)
      b.add(g, color, { rot: [(rnd() - 0.5) * messy * 0.3, (i / n) * TAU + k * 0.9, 0] })
    }
  })
}

const daisy = (b: Builder, n: number, petalColor: string, centerColor: string, r: number, domed: number) => {
  for (let i = 0; i < n; i++) {
    b.group({ rot: [0, (i / n) * TAU + (i % 2) * 0.05, 0] }, () =>
      b.add(ball(12, 8), petalColor, {
        at: [0, 0.035 + (i % 2) * 0.012, r * 0.62], rot: [-0.12, 0, 0], scale: [(r * 1.9) / n + 0.012, 0.022, r * 0.42],
      }))
  }
  b.add(ball(), centerColor, { at: [0, 0.045, 0], scale: [r * 0.33, domed, r * 0.33] })
}

const leaf = (l: number, w: number, fold = 0.25) => {
  const g = new THREE.PlaneGeometry(1, 1, 6, 10)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5
    const x = p.getX(i) * 2 * w * Math.sin(Math.PI * t ** 0.8) ** 0.8
    p.setXYZ(i, x, Math.abs(x) * fold + Math.sin(t * 2.6) * l * 0.12, -t * l)
  }
  g.computeVertexNormals()
  return g
}

/** Loto: pétalos en punta, cóncavos, cada vuelta más parada que la anterior. */
const lotus = (b: Builder, outer: string, inner: string, size: number) => {
  const layers: [count: number, tilt: number, length: number, width: number][] = [[9, 0.28, 0.26, 0.07], [8, 0.68, 0.24, 0.068], [7, 1.02, 0.2, 0.058]]
  layers.forEach(([n, tilt, l, w], k) => {
    for (let i = 0; i < n; i++) {
      b.group({ rot: [0, ((i + (k % 2) / 2) / n) * TAU, 0] }, () =>
        b.add(leaf(l * size, w * size, 0.55), k === 2 ? inner : outer, { at: [0, 0.02 * size + k * 0.012, -0.02 * size], rot: [tilt, 0, 0] }))
    }
  })
  b.add(new THREE.CylinderGeometry(0.045, 0.03, 0.06, 16), '#e3b53f', { at: [0, 0.07 * size, 0], scale: size })
}

const DARK = '#3a2420'

const MOLD_MAKERS: Record<MoldId, (b: Builder) => void> = {
  corazon: (b) => void b.add(slab(heart(0.0125), 0.05, 0.05), W),
  estrella: (b) => void b.add(slab(star(5, 0.22, 0.105), 0.03, 0.055), W),
  luna: (b) => {
    const s = new THREE.Shape()
    s.absarc(0, 0, 0.21, 0.75, TAU - 0.75, false)
    s.absarc(0.06, 0, 0.171, TAU - 0.99, 0.99, true)
    b.add(slab(s, 0.05, 0.035, 30), W, { at: [0.03, 0, 0] })
    b.add(slab(star(5, 0.055, 0.025), 0.03, 0.014), W, { at: [0.09, 0, 0] })
  },
  rosa: (b) => rose(b, [W, W], 0.235, 5, 0.06),
  margarita: (b) => daisy(b, 11, W, '#f4d9a0', 0.25, 0.07),
  osito: (b) => {
    b.add(ball(), W, { at: [0, 0.1, 0.02], scale: [0.19, 0.12, 0.17] })
    for (const x of [-0.14, 0.14]) {
      b.add(ball(), W, { at: [x, 0.08, -0.12], scale: [0.075, 0.07, 0.075] })
      b.add(ball(), '#d8c4b4', { at: [x, 0.125, -0.11], scale: [0.04, 0.035, 0.04] })
      b.add(ball(), '#3a2420', { at: [x * 0.5, 0.205, -0.01], scale: 0.02 })
    }
    b.add(ball(), W, { at: [0, 0.18, 0.075], scale: [0.085, 0.06, 0.065] })
    b.add(ball(), '#3a2420', { at: [0, 0.235, 0.055], scale: [0.03, 0.018, 0.022] })
  },
  gatito: (b) => {
    b.add(ball(), W, { at: [0, 0.09, 0.02], scale: [0.2, 0.11, 0.165] })
    for (const x of [-0.12, 0.12]) {
      b.add(new THREE.ConeGeometry(0.075, 0.15, 12), W, { at: [x, 0.085, -0.15], rot: [-Math.PI / 2, 0, -x * 2.2], scale: [1, 1, 0.8] })
      b.add(ball(), '#3a2420', { at: [x * 0.62, 0.185, 0.0], scale: [0.018, 0.014, 0.026] })
      for (const k of [-0.2, 0.15]) {
        b.add(tube([[x * 0.75, 0.165, 0.07], [x * 1.25, 0.15, 0.07 + k * 0.1], [x * 1.75, 0.12, 0.07 + k * 0.25]], 0.005, 8, 5), '#5a3c34')
      }
    }
    b.add(ball(), '#b5625e', { at: [0, 0.198, 0.05], scale: [0.02, 0.012, 0.015] })
  },
  conchita: (b) => {
    const nu = 72
    const nv = 14
    const g = new THREE.PlaneGeometry(1, 1, nu, nv)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2
      const v = p.getY(i) + 0.5
      const rib = Math.cos(u * 9 * Math.PI)
      const r = 0.38 * v * (1 - 0.13 * u * u) * (1 + 0.025 * rib * v)
      const a = u * 1.05
      const edge = Math.sqrt(Math.max(0, 1 - u * u))
      p.setXYZ(i, Math.sin(a) * r, 0.012 + Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.06)) * 0.11 * (0.35 + 0.65 * edge) + 0.014 * rib * v, 0.19 - Math.cos(a) * r)
    }
    g.computeVertexNormals()
    b.add(g, W)
    b.add(ball(), W, { at: [0, 0.03, 0.18], scale: [0.09, 0.035, 0.035] })
  },
  mono: (b) => {
    for (const x of [-1, 1]) {
      b.add(new THREE.TorusGeometry(0.075, 0.034, 10, 24), W, { at: [x * 0.12, 0.05, 0], rot: [Math.PI / 2, 0, x * 0.25], scale: [1.35, 1, 1.5] })
      b.add(ball(), W, { at: [x * 0.085, 0.035, 0.12], rot: [0, x * 0.45, 0], scale: [0.045, 0.03, 0.12] })
    }
    b.add(ball(), W, { at: [0, 0.06, 0], scale: [0.055, 0.055, 0.05] })
  },
  hongo: (b) => {
    const cap = new THREE.LatheGeometry([[0.001, 0.16], [0.09, 0.145], [0.16, 0.09], [0.19, 0.01], [0.17, -0.015], [0.06, 0], [0.001, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 28)
    const stem = new THREE.LatheGeometry([[0.001, 0], [0.085, 0.005], [0.075, 0.07], [0.055, 0.18], [0.001, 0.19]].map(([x, y]) => new THREE.Vector2(x, y)), 20)
    // Acostado, para que se reconozca mirando la vela desde arriba.
    b.group({ at: [0, 0.13, 0.19], rot: [-1.05, 0, 0] }, () => {
      b.add(stem, '#f6e8cf')
      b.add(cap, W, { at: [0, 0.16, 0] })
      for (const [a, r, s] of [[0.15, 0.1, 0.034], [1.2, 0.13, 0.026], [-0.95, 0.13, 0.028], [0.5, 0.165, 0.02], [3.1, 0.06, 0.03], [-0.35, 0.168, 0.018], [2, 0.12, 0.024], [4.3, 0.12, 0.024]]) {
        b.add(ball(10, 8), '#f6e8cf', { at: [Math.sin(a) * r, 0.16 + 0.165 - r * r * 4.1, Math.cos(a) * r], scale: s })
      }
    })
  },
  mariposa: (b) => {
    for (const x of [-1, 1]) {
      const wing = outline([[0, 0.02], [0.05, 0.14], [0.17, 0.2], [0.24, 0.13], [0.2, 0.02], [0.13, -0.02], [0.18, -0.09], [0.13, -0.18], [0.05, -0.14], [0, -0.04]].map(([a, c]): [number, number] => [a * x, c]), true)
      b.add(slab(wing, 0.015, 0.016), W, { at: [x * 0.02, 0.02, 0], rot: [0, 0, x * 0.28] })
    }
    b.add(ball(), W, { at: [0, 0.055, 0.01], scale: [0.026, 0.03, 0.14] })
    for (const x of [-1, 1]) b.add(tube([[0, 0.06, -0.12], [x * 0.03, 0.09, -0.19], [x * 0.07, 0.09, -0.23]], 0.007, 8, 5), W)
  },
  nube: (b) => {
    for (const [x, z, r] of [[-0.15, 0.03, 0.09], [-0.05, -0.05, 0.12], [0.08, -0.03, 0.105], [0.17, 0.04, 0.08], [0.02, 0.05, 0.1]]) {
      b.add(ball(), W, { at: [x, 0.05, z], scale: [r, r * 0.8, r] })
    }
  },
  sol: (b) => {
    for (let i = 0; i < 12; i++) {
      b.group({ rot: [0, (i / 12) * TAU, 0] }, () =>
        b.add(new THREE.ConeGeometry(0.036, i % 2 ? 0.085 : 0.12, 10), W, { at: [0, 0.045, -0.185], rot: [-Math.PI / 2, 0, 0], scale: [1, 1, 0.8] }))
    }
    b.add(ball(28, 16), W, { at: [0, 0.055, 0], scale: [0.16, 0.075, 0.16] })
    for (const x of [-0.055, 0.055]) {
      b.add(ball(10, 8), DARK, { at: [x, 0.123, -0.02], scale: [0.014, 0.01, 0.018] })
      b.add(ball(10, 8), '#e08a70', { at: [x * 1.75, 0.103, 0.03], scale: [0.022, 0.01, 0.015] })
    }
    b.add(tube([[-0.045, 0.118, 0.035], [0, 0.117, 0.065], [0.045, 0.118, 0.035]], 0.008, 12, 6), DARK)
  },
  loto: (b) => lotus(b, W, '#fff1e0', 1),
  nenufar: (b) => {
    const pad = new THREE.CylinderGeometry(0.25, 0.235, 0.03, 48, 1, false, 0.5, TAU - 0.55)
    b.add(pad, W, { at: [0, 0.02, 0] })
    b.add(new THREE.TorusGeometry(0.245, 0.014, 8, 48, TAU - 0.55), W, { at: [0, 0.036, 0], rot: [Math.PI / 2, 0, -Math.PI / 2 + 0.5 + 0.55] })
    for (let i = 0; i < 9; i++) {
      const a = 0.75 + (i / 8) * (TAU - 1.05)
      b.add(tube([[0, 0.036, 0], [Math.sin(a) * 0.12, 0.039, Math.cos(a) * 0.12], [Math.sin(a) * 0.23, 0.036, Math.cos(a) * 0.23]], 0.006, 8, 5), W)
    }
    b.group({ at: [-0.05, 0.03, -0.06] }, () => lotus(b, '#f0a9ba', '#f8d3d8', 0.58))
  },
  sapito: (b) => {
    b.add(ball(), W, { at: [0, 0.085, -0.04], scale: [0.14, 0.085, 0.15] })
    b.add(ball(), W, { at: [0, 0.11, 0.07], scale: [0.125, 0.075, 0.1] })
    for (const x of [-1, 1]) {
      b.add(ball(), W, { at: [x * 0.135, 0.06, -0.09], rot: [0, x * -0.5, 0], scale: [0.055, 0.055, 0.11] })
      b.add(ball(), W, { at: [x * 0.17, 0.02, 0.03], rot: [0, x * 0.6, 0], scale: [0.032, 0.018, 0.075] })
      b.add(ball(), W, { at: [x * 0.095, 0.03, 0.14], scale: [0.03, 0.035, 0.045] })
      b.add(ball(), W, { at: [x * 0.07, 0.175, 0.06], scale: 0.042 })
      b.add(ball(), '#fdf3dc', { at: [x * 0.073, 0.192, 0.078], scale: 0.032 })
      b.add(ball(), DARK, { at: [x * 0.075, 0.207, 0.093], scale: 0.018 })
      b.add(ball(10, 8), '#e58f86', { at: [x * 0.085, 0.13, 0.13], scale: [0.018, 0.012, 0.015] })
    }
    b.add(tube([[-0.06, 0.135, 0.148], [0, 0.118, 0.172], [0.06, 0.135, 0.148]], 0.007, 12, 6), DARK)
  },
  luciernaga: (b) => {
    // La colita brilla: su color pasa de 1, así se ve encendida aun en la sombra.
    const glow = new THREE.Color('#e6ff5c').multiplyScalar(1.7)
    b.add(ball(), glow, { at: [0, 0.07, -0.12], scale: [0.07, 0.062, 0.1] })
    for (const z of [-0.08, -0.125, -0.165]) b.add(new THREE.TorusGeometry(0.066, 0.007, 6, 24), '#a8b53a', { at: [0, 0.07, z], scale: [1 - Math.abs(z + 0.11) * 3, 0.9 - Math.abs(z + 0.11) * 3, 1] })
    b.add(ball(), '#5a3a34', { at: [0, 0.075, 0.02], scale: [0.062, 0.055, 0.075] })
    b.add(ball(), '#3a2726', { at: [0, 0.08, 0.11], scale: [0.05, 0.045, 0.045] })
    for (const x of [-1, 1]) {
      b.add(ball(16, 10), W, { at: [x * 0.13, 0.1, -0.055], rot: [0, x * 0.75, x * 0.2], scale: [0.062, 0.012, 0.15] })
      b.add(ball(10, 8), '#fdf3dc', { at: [x * 0.026, 0.105, 0.138], scale: 0.016 })
      b.add(tube([[x * 0.02, 0.1, 0.14], [x * 0.05, 0.14, 0.18], [x * 0.09, 0.13, 0.22]], 0.006, 10, 5), '#3a2726')
    }
  },
  estrellaMar: (b) => {
    const s = outline(Array.from({ length: 20 }, (_, i): [number, number] => {
      const a = (i / 20) * TAU
      const r = [0.24, 0.17, 0.1, 0.17][i % 4]
      const turn = i % 4 === 1 ? -0.13 : i % 4 === 3 ? 0.13 : 0
      return [Math.sin(a + turn) * r, Math.cos(a + turn) * r]
    }), true)
    b.add(slab(s, 0.012, 0.032, 12), W)
    b.add(ball(), W, { at: [0, 0.05, 0], scale: [0.1, 0.05, 0.1] })
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU
      for (let k = 0; k < 6; k++) {
        const r = 0.03 + k * 0.036
        b.add(ball(8, 6), '#fbe6c8', { at: [Math.sin(a) * r, 0.103 - k * 0.0055, -Math.cos(a) * r], scale: 0.0145 - k * 0.0012 })
      }
    }
  },
  caballito: (b) => {
    // Acostado de perfil: una fila de bolitas que engorda en la panza y termina en la cola enrulada.
    const spine = new THREE.CatmullRomCurve3([[-0.02, -0.17], [0.05, -0.13], [0.055, -0.05], [0.02, 0.03], [0.02, 0.11], [0.07, 0.18], [0.055, 0.25], [-0.015, 0.255], [-0.035, 0.205], [0.005, 0.19]].map(([x, z]) => new THREE.Vector3(x, 0, z)))
    for (let i = 0; i <= 46; i++) {
      const t = i / 46
      const r = t < 0.12 ? 0.055 : 0.02 + 0.055 * Math.exp(-(((t - 0.33) / 0.16) ** 2)) + 0.02 * (1 - t)
      const p = spine.getPoint(t)
      b.add(ball(12, 9), W, { at: [p.x, 0.055, p.z], scale: [r, r * 0.8 * (i % 2 ? 1 : 1.07), r] })
    }
    b.add(tube([[-0.04, 0.055, -0.165], [-0.09, 0.052, -0.145], [-0.135, 0.05, -0.135]], 0.02, 10, 9), W)
    b.add(ball(), W, { at: [-0.135, 0.05, -0.135], scale: [0.018, 0.026, 0.028] })
    for (const [x, z, a] of [[0, -0.235, 0], [0.04, -0.222, 0.5], [-0.035, -0.222, -0.45]]) b.add(new THREE.ConeGeometry(0.016, 0.05, 8), W, { at: [x, 0.055, z], rot: [-Math.PI / 2, 0, -a] })
    b.add(slab(outline([[0, 0.05], [0.075, 0.075], [0.06, 0.02], [0.085, -0.01], [0.05, -0.04], [0, -0.05]], true), 0.008, 0.01), W, { at: [0.095, 0.035, -0.03] })
    b.add(ball(10, 8), DARK, { at: [-0.018, 0.1, -0.175], scale: 0.014 })
  },
}

/** Rodaja cítrica seca: cáscara, parte blanca y gajos translúcidos. */
const citrus = (b: Builder, rind: string, pith: string, pulp: [string, string], r: number, n: number) => {
  const rnd = random(9)
  const disc = new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.03, 40)
  b.add(disc, pith, { at: [0, 0.035, 0] })
  b.add(new THREE.TorusGeometry(r, 0.024, 8, 44), rind, { at: [0, 0.035, 0], rot: [Math.PI / 2, 0, 0] })
  for (let i = 0; i < n; i++) {
    const half = Math.PI / n - 0.05
    const s = new THREE.Shape()
    s.moveTo(0, r * 0.14)
    s.lineTo(-Math.sin(half) * r * 0.78, Math.cos(half) * r * 0.78)
    s.quadraticCurveTo(0, r * 0.93, Math.sin(half) * r * 0.78, Math.cos(half) * r * 0.78)
    s.closePath()
    const color = new THREE.Color(pulp[0]).lerp(new THREE.Color(pulp[1]), rnd())
    b.add(slab(s, 0.012, 0.009, 6), color, { at: [0, 0.036, 0], rot: [0, (i / n) * TAU, 0] })
  }
}

const BOTANICAL_MAKERS: Record<BotanicalId, (b: Builder) => void> = {
  lavanda: (b) => {
    const rnd = random(21)
    for (const [dx, turn] of [[-0.06, -0.14], [0.05, 0.1]]) {
      b.group({ at: [dx, 0.04, 0], rot: [0, turn, 0] }, () => {
        b.add(tube([[0, 0, 0.36], [0.015, 0.01, 0.1], [0, 0.02, -0.3]], 0.01, 14, 5), '#7c8a5e')
        for (let i = 0; i < 30; i++) {
          const t = i / 29
          const a = i * 2.4
          const r = 0.042 * (1 - t * 0.55)
          b.add(ball(7, 5), ['#7b62a8', '#9078bd', '#634b8f'][i % 3], {
            at: [Math.cos(a) * r, 0.02 + Math.sin(a) * r, 0.02 - t * 0.33], rot: [rnd(), a, 0], scale: [0.021, 0.019, 0.032],
          })
        }
      })
    }
  },
  rosaSeca: (b) => {
    for (const a of [0.6, 2.9]) b.add(leaf(0.3, 0.085), '#6f7a4c', { at: [0, 0.03, 0], rot: [0, a, 0] })
    rose(b, ['#6f1f33', '#a94a5b'], 0.235, 33, 0.36)
  },
  manzanilla: (b) => {
    b.group({ at: [-0.1, 0, 0.05] }, () => daisy(b, 14, '#f2e8d0', '#d99a25', 0.16, 0.075))
    b.group({ at: [0.13, 0.01, -0.1], rot: [0.2, 1, 0.15], scale: 0.85 }, () => daisy(b, 13, '#eee0c0', '#cf8d1e', 0.16, 0.075))
  },
  aciano: (b) => {
    for (let i = 0; i < 26; i++) {
      const ring = i % 2
      b.group({ rot: [0, i * 2.4, 0] }, () =>
        b.add(leaf(0.2 - ring * 0.05, 0.034), ['#3f5cae', '#5873c4', '#2f4690'][i % 3], { at: [0, 0.03 + ring * 0.03, 0], rot: [0.25 + ring * 0.5, 0, 0] }))
    }
    b.add(ball(), '#4a3a78', { at: [0, 0.07, 0], scale: [0.04, 0.045, 0.04] })
  },
  petalos: (b) => {
    const rnd = random(4)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4
      const r = 0.05 + 0.2 * Math.sqrt(i / 7)
      b.add(petal(), ['#b8505f', '#d98a8c', '#8f2e44', '#e6b0a4'][i % 4], {
        at: [Math.cos(a) * r, 0.045, Math.sin(a) * r], rot: [-1.3 + rnd() * 0.4, rnd() * 6, 0], scale: [0.085, 0.1, 0.05], order: 'YXZ',
      })
    }
  },
  eucalipto: (b) => {
    b.add(tube([[-0.03, 0.03, 0.36], [0.02, 0.05, 0.05], [0, 0.04, -0.34]], 0.011, 16, 5), '#8a6a4c')
    for (let i = 0; i < 7; i++) {
      const t = i / 6
      const s = 0.1 - t * 0.045
      for (const x of [-1, 1]) {
        b.add(ball(14, 6), i % 2 ? '#8fa894' : '#7a9683', {
          at: [x * s * 0.95, 0.055 + (i % 2) * 0.014, 0.26 - t * 0.56], rot: [0.2, 0, x * 0.25], scale: [s, 0.008, s * 0.86],
        })
      }
    }
  },
  romero: (b) => {
    b.add(tube([[0, 0.02, 0.34], [0.02, 0.05, 0], [-0.01, 0.05, -0.32]], 0.012, 14, 5), '#7a5c3c')
    for (let i = 0; i < 44; i++) {
      const t = i / 43
      b.group({ at: [0, 0.045, 0.28 - t * 0.6], rot: [0, 0, i * 2.4] }, () =>
        b.add(ball(6, 4), i % 3 ? '#5f7550' : '#7d9168', { at: [0.05, 0, -0.035], rot: [0, 0.65, 0], scale: [0.068 - t * 0.02, 0.008, 0.012] }))
    }
  },
  naranja: (b) => citrus(b, '#b8561a', '#e0a45c', ['#d9701c', '#b84f12'], 0.24, 10),
  limon: (b) => citrus(b, '#c79a22', '#ecd98e', ['#dcb840', '#c29a2c'], 0.21, 9),
  frutilla: (b) => {
    const s = outline([[0, -0.24], [0.11, -0.13], [0.18, 0.03], [0.14, 0.14], [0.03, 0.16], [-0.03, 0.16], [-0.14, 0.14], [-0.18, 0.03], [-0.11, -0.13]], true)
    const inner = outline([[0, -0.13], [0.06, -0.06], [0.085, 0.04], [0.05, 0.09], [0, 0.07], [-0.05, 0.09], [-0.085, 0.04], [-0.06, -0.06]], true)
    b.add(slab(s, 0.02, 0.016), '#a32626', { rot: [0.05, 0, 0.04] })
    b.add(slab(inner, 0.006, 0.008), '#dd8d78', { at: [0, 0.046, 0] })
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU
      b.add(ball(6, 5), '#e6c26a', { at: [Math.sin(a) * 0.125, 0.055, 0.02 + Math.cos(a) * (Math.cos(a) > 0 ? 0.17 : 0.11)], scale: [0.008, 0.005, 0.012] })
    }
  },
  canela: (b) => {
    const scroll = (flip: number) => {
      const pts: [number, number][] = []
      for (let i = 0; i <= 30; i++) { const a = (i / 30) * TAU * 1.35; const r = 0.064 - i * 0.0011; pts.push([Math.cos(a) * r * flip, Math.sin(a) * r]) }
      for (let i = 30; i >= 0; i--) { const a = (i / 30) * TAU * 1.35; const r = 0.053 - i * 0.0011; pts.push([Math.cos(a) * r * flip, Math.sin(a) * r]) }
      return new THREE.ExtrudeGeometry(outline(pts), { depth: 0.66, bevelEnabled: false })
    }
    b.add(scroll(1), '#8a4a26', { at: [-0.063, 0.065, -0.33] })
    b.add(scroll(-1), '#9c5830', { at: [0.063, 0.065, -0.33] })
    b.add(scroll(1), '#7a3f20', { at: [-0.3, 0.155, 0.1], rot: [0, 1.25, 0], scale: [0.9, 0.9, 0.9] })
  },
  anis: (b) => {
    for (let i = 0; i < 8; i++) {
      b.group({ rot: [0, (i / 8) * TAU, 0] }, () => {
        b.add(ball(12, 8), '#6b3a1e', { at: [0, 0.05, 0.14], scale: [0.042, 0.045, 0.125] })
        b.add(ball(10, 6), '#3e1f10', { at: [0, 0.083, 0.14], scale: [0.018, 0.018, 0.095] })
        b.add(ball(10, 8), '#c98b4e', { at: [0, 0.092, 0.13], scale: [0.018, 0.014, 0.03] })
      })
    }
    b.add(ball(), '#5a2f18', { at: [0, 0.055, 0], scale: [0.045, 0.04, 0.045] })
  },
  cafe: (b) => {
    for (const [x, z, a, t] of [[-0.12, 0.05, 0.4, 0], [0.09, 0.1, 1.9, 0.1], [0.03, -0.11, 2.8, -0.1], [0.19, -0.06, 0.9, 0.2], [-0.15, -0.13, 1.4, 0]]) {
      b.group({ at: [x, 0.045, z], rot: [t, a, t] }, () => {
        b.add(ball(16, 10), '#4f2d1a', { scale: [0.06, 0.045, 0.085] })
        b.add(tube([[0.008, 0.043, -0.075], [-0.008, 0.049, 0], [0.008, 0.043, 0.075]], 0.008, 10, 5), '#26130a')
      })
    }
  },
  pimienta: (b) => {
    const rnd = random(12)
    b.add(tube([[-0.2, 0.03, 0.14], [0, 0.06, 0], [0.18, 0.04, -0.18]], 0.009, 12, 5), '#7d5f3f')
    for (let i = 0; i < 17; i++) {
      const t = i / 16
      const r = 0.036 + rnd() * 0.014
      b.add(ball(12, 9), ['#c2424e', '#d9737a', '#a32c3c'][i % 3], {
        at: [-0.2 + t * 0.38 + (rnd() - 0.5) * 0.17, r + rnd() * 0.05, 0.14 - t * 0.32 + (rnd() - 0.5) * 0.17], scale: r,
      })
    }
  },
}

const cache = new Map<string, THREE.BufferGeometry>()

/** La geometría se comparte entre adornos iguales; por eso nadie la libera al sacar uno. */
export const topperGeometry = (kind: MoldId | BotanicalId) => {
  let g = cache.get(kind)
  if (!g) {
    const b = new Builder()
    const make = { ...MOLD_MAKERS, ...BOTANICAL_MAKERS }[kind]
    make(b)
    g = b.build()
    cache.set(kind, g)
  }
  return g
}

export const isMold = (kind: string): kind is MoldId => Object.hasOwn(MOLD_MAKERS, kind)
