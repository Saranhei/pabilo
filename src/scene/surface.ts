/**
 * Geometría de los frascos. Un frasco es un perfil (radio según la altura) y una sección (círculo,
 * cuadrado, octógono). Etiqueta, stickers y cera usan las mismas dos funciones, así que siempre calzan.
 * El ángulo 0 mira al frente (+z) y crece hacia la derecha (+x).
 */
import * as THREE from 'three'
import type { JarId } from '../domain/catalog'

export type Section = (angle: number) => number
export type JarShape = {
  height: number
  kind: 'vidrio' | 'taza' | 'lata'
  section: Section
  /** Sección sin las estrías, para apoyar papeles encima. */
  smoothSection: Section
  radius: (y: number) => number
  wall: number
  base: number // altura donde empieza la cera
  fill: number // altura de la cera nueva
  label: { y: number; h: number; arc: number }
  outer: number[] // alturas del perfil
  /** Cuánto de la cera es aprovechable para adornos, en los frascos con entradas. */
  spread: number
  /** Borde ondulado: cuánto sube o baja cada punto de arriba. */
  wave?: (angle: number, y: number) => number
  /** Lleva una cinta con moño a esta altura. */
  ribbon?: number
  flat?: number // cantidad de caras, si tiene caras planas
}

const round: Section = () => 1
const square: Section = (a) => (Math.abs(Math.cos(a)) ** 7 + Math.abs(Math.sin(a)) ** 7) ** (-1 / 7)
const octagon: Section = (a) => {
  const step = Math.PI / 4
  const local = ((((a + step / 2) % step) + step) % step) - step / 2
  return Math.cos(step / 2) / Math.cos(local)
}
const fluted: Section = (a) => 1 - 0.045 * (0.5 + 0.5 * Math.cos(30 * a)) ** 0.8

/** Estrella de cinco puntas redondeadas, con una entrada al frente. */
const star: Section = (a) => {
  const valley = 0.64
  const half = Math.PI / 5
  const edge = (angle: number) => {
    const t = Math.abs(((((angle + half * 2) % (half * 2)) + half * 2) % (half * 2)) - half)
    return (valley * Math.sin(half)) / (valley * Math.sin(half - t) + Math.sin(t))
  }
  return [-0.14, -0.07, 0, 0.07, 0.14].reduce((sum, d) => sum + edge(a + d), 0) / 5
}
/** El papel no entra en los huecos de la estrella: va estirado de punta a punta. */
const pentagon: Section = (a) => {
  const step = (Math.PI * 2) / 5
  const local = ((((a + step / 2) % step) + step) % step) - step / 2
  return (Math.cos(step / 2) / Math.cos(local)) * 0.95
}
const petals: Section = (a) => 0.945 + 0.055 * Math.cos(8 * a)

/** Interpolación cúbica monótona: curvas suaves sin que el vidrio se pase de los puntos pedidos. */
const curve = (pts: [number, number][]) => {
  const n = pts.length
  const slope = pts.slice(1).map(([r, y], i) => (r - pts[i][0]) / (y - pts[i][1]))
  const m = pts.map((_, i) => {
    if (i === 0) return slope[0]
    if (i === n - 1) return slope[n - 2]
    return slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])
  })
  return (y: number) => {
    if (y <= pts[0][1]) return pts[0][0]
    if (y >= pts[n - 1][1]) return pts[n - 1][0]
    let i = 0
    while (y > pts[i + 1][1]) i++
    const h = pts[i + 1][1] - pts[i][1]
    const t = (y - pts[i][1]) / h
    const t2 = t * t
    const t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * pts[i][0] + (t3 - 2 * t2 + t) * h * m[i]
      + (-2 * t3 + 3 * t2) * pts[i + 1][0] + (t3 - t2) * h * m[i + 1]
  }
}

const heights = (h: number, n = 44) =>
  [0, 0.012, 0.03, 0.055, 0.09, ...Array.from({ length: n }, (_, i) => 0.13 + ((h - 0.13) * i) / (n - 1))]

type Spec = Partial<JarShape> & { pts: [number, number][]; label: JarShape['label'] }
const shape = ({ pts, ...s }: Spec): JarShape => {
  const height = pts[pts.length - 1][1]
  const section = s.section ?? round
  return {
    height, section, smoothSection: section, radius: curve(pts), kind: 'vidrio', wall: 0.05, base: 0.13,
    fill: height - 0.42, spread: 1, outer: heights(height), ...s,
  }
}

export const JAR_SHAPES: Record<JarId, JarShape> = {
  recto: shape({ pts: [[0.84, 0], [0.93, 0.04], [0.98, 0.14], [0.98, 2.1]], label: { y: 0.98, h: 1.06, arc: 1.5 } }),
  boticario: shape({
    pts: [[0.86, 0], [0.96, 0.05], [1, 0.16], [1, 1.62], [0.95, 1.8], [0.8, 1.97], [0.74, 2.08], [0.74, 2.3], [0.8, 2.34], [0.8, 2.46]],
    fill: 1.62, label: { y: 0.88, h: 1.0, arc: 1.55 },
  }),
  mermelada: shape({
    pts: [[0.84, 0], [0.96, 0.06], [1, 0.2], [1, 1.5], [0.97, 1.68], [0.87, 1.83], [0.85, 1.9], [0.85, 1.96], [0.885, 1.99], [0.85, 2.02], [0.85, 2.08], [0.885, 2.11], [0.85, 2.14], [0.85, 2.24]],
    fill: 1.66, label: { y: 0.84, h: 0.96, arc: 1.5 },
  }),
  cuadrado: shape({
    pts: [[0.78, 0], [0.84, 0.05], [0.86, 0.14], [0.86, 1.9]],
    section: square, label: { y: 0.94, h: 1.0, arc: 1.6 },
  }),
  octogonal: shape({
    pts: [[0.84, 0], [0.96, 0.08], [1, 0.2], [1, 1.66], [0.9, 1.84], [0.86, 1.9], [0.86, 2.08]],
    section: octagon, flat: 8, fill: 1.62, label: { y: 0.92, h: 0.96, arc: 1.45 },
  }),
  estriado: shape({
    pts: [[0.8, 0], [0.9, 0.05], [0.94, 0.16], [1.02, 1.95]],
    section: fluted, smoothSection: round, label: { y: 0.98, h: 0.96, arc: 1.45 },
  }),
  copon: shape({
    pts: [[0.68, 0], [0.7, 0.04], [0.6, 0.08], [0.2, 0.17], [0.13, 0.3], [0.15, 0.46], [0.4, 0.6], [0.8, 0.84], [1.0, 1.2], [1.03, 1.55], [0.98, 2.0], [0.97, 2.12]],
    base: 0.72, fill: 1.74, label: { y: 1.4, h: 0.72, arc: 1.3 },
  }),
  estrella: shape({
    pts: [[1.02, 0], [1.12, 0.05], [1.17, 0.15], [1.17, 1.86]],
    section: star, smoothSection: pentagon, spread: 0.72, label: { y: 0.92, h: 0.84, arc: 0.98 },
  }),
  bolsita: shape({
    pts: [[0.62, 0], [0.84, 0.05], [1.0, 0.2], [1.13, 0.62], [1.1, 0.95], [0.94, 1.26], [0.7, 1.52], [0.63, 1.64], [0.72, 1.8], [0.98, 2.14]],
    section: petals, smoothSection: round, fill: 1.12, spread: 0.92, ribbon: 1.64, label: { y: 0.66, h: 0.66, arc: 1.25 },
    wave: (a, y) => 0.085 * Math.cos(8 * a) * Math.max(0, (y - 1.64) / 0.5) ** 2,
  }),
  taza: shape({
    pts: [[0.64, 0], [0.68, 0.05], [0.7, 0.09], [0.9, 0.24], [1.03, 0.6], [1.06, 1.0], [1.06, 1.5]],
    kind: 'taza', wall: 0.085, fill: 1.3, label: { y: 0.86, h: 0.84, arc: 1.4 },
  }),
  lata: shape({
    pts: [[1.06, 0], [1.1, 0.02], [1.1, 0.07], [1.07, 0.1], [1.07, 1.14], [1.11, 1.17], [1.11, 1.22]],
    kind: 'lata', wall: 0.035, base: 0.08, fill: 1.02, label: { y: 0.62, h: 0.84, arc: 1.5 },
  }),
}

export const innerRadius = (j: JarShape, y: number) => j.radius(y) - j.wall
const SEGMENTS = 128

/** Une anillos [radio, altura] en una malla cerrada alrededor del eje. */
export const sweep = (rings: [number, number][], section: Section, segments = SEGMENTS, flat = false, wave?: JarShape['wave']) => {
  const pos: number[] = []
  const uv: number[] = []
  const index: number[] = []
  rings.forEach(([r, y], i) => {
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2 + Math.PI + (flat ? Math.PI / segments : 0)
      const f = r * section(a)
      pos.push(Math.sin(a) * f, y + (wave?.(a, y) ?? 0), Math.cos(a) * f)
      uv.push(s / segments, i / (rings.length - 1))
    }
  })
  const row = segments + 1
  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < segments; s++) {
      const a = i * row + s
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
  }
  let g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  if (flat) g = g.toNonIndexed()
  g.computeVertexNormals()
  if (!flat) weldSeam(g, rings.length, row)
  return g
}

/** La primera y la última columna son el mismo lugar: comparten normal para que no se vea la costura. */
const weldSeam = (g: THREE.BufferGeometry, rows: number, row: number) => {
  const n = g.getAttribute('normal')
  const v = new THREE.Vector3()
  const w = new THREE.Vector3()
  for (let i = 0; i < rows; i++) {
    const a = i * row
    const b = a + row - 1
    v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(b, v.x, v.y, v.z)
  }
}

export const jarGeometry = (j: JarShape) => {
  const out = j.outer.map((y): [number, number] => [j.radius(y), y])
  const inY = j.outer.filter((y) => y > j.base).reverse()
  const t = j.wall / 2
  const top = j.radius(j.height)
  const rim: [number, number][] = [0.25, 0.5, 0.75].map((k) => [
    top - t + t * Math.cos(Math.PI * k), j.height + t * 0.9 * Math.sin(Math.PI * k),
  ])
  const inner = inY.map((y): [number, number] => [innerRadius(j, y), y])
  const floor = innerRadius(j, j.base)
  const rings: [number, number][] = [
    [0.0001, 0.01], ...out, ...rim, ...inner, [floor * 0.97, j.base - 0.02], [0.0001, j.base - 0.03],
  ]
  return sweep(rings, j.section, j.flat ?? (j.section === fluted ? 240 : SEGMENTS), j.flat !== undefined, j.wave)
}

/** Un pedazo de papel que sigue la curva del frasco. */
export const patchGeometry = (
  j: JarShape, center: { angle: number; y: number }, arc: number, h: number, rot = 0, lift = 0.012,
) => {
  const nx = 36
  const ny = 14
  const g = new THREE.PlaneGeometry(1, 1, nx, ny)
  const p = g.getAttribute('position')
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const w = arc * j.radius(center.y)
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i) * w
    const py = p.getY(i) * h
    const y = center.y + px * sin + py * cos
    const along = (px * cos - py * sin) / j.radius(center.y)
    // En el frasco cuadrado el frente es plano: el papel se apoya sin estirarse hacia las puntas.
    const a = center.angle + (j.section === square && center.angle === 0 ? Math.atan(along) : along)
    const r = j.radius(y) * j.smoothSection(a) + lift
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r)
  }
  g.computeVertexNormals()
  return g
}
