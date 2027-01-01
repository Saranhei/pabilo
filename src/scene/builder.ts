/** Junta muchas piezas de colores en una sola malla: cada adorno cuesta una sola llamada de dibujo. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Place = {
  at?: [number, number, number]
  rot?: [number, number, number]
  scale?: number | [number, number, number]
  order?: THREE.EulerOrder
}

export class Builder {
  private parts: THREE.BufferGeometry[] = []
  private parent = new THREE.Matrix4()

  /** Todo lo que se agregue dentro de `draw` se mueve junto. */
  group(place: Place, draw: () => void) {
    const before = this.parent
    this.parent = before.clone().multiply(matrix(place))
    draw()
    this.parent = before
    return this
  }

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, place: Place = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    g.applyMatrix4(this.parent.clone().multiply(matrix(place)))
    const c = new THREE.Color(color)
    const n = g.getAttribute('position').count
    const colors = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.parts.push(g)
    return this
  }

  build() {
    const merged = mergeGeometries(this.parts)
    this.parts.forEach((p) => p.dispose())
    return merged
  }
}

const matrix = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1, order = 'XYZ' }: Place) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, order)),
    typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale),
  )

/** Azar repetible: el mismo adorno sale siempre igual. */
export const random = (seed: number) => () => {
  seed = (seed * 16807 + 11) % 2147483647
  return seed / 2147483647
}

export const ball = (w = 18, h = 12) => new THREE.SphereGeometry(1, w, h)

export const tube = (pts: [number, number, number][], r: number, segs = 20, sides = 7) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), segs, r, sides)

/** Forma plana con borde redondeado, acostada sobre la cera. */
export const slab = (s: THREE.Shape | THREE.Shape[], depth: number, bevel: number, curve = 20) => {
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: curve,
  })
  g.rotateX(-Math.PI / 2)
  g.translate(0, bevel, 0)
  return g
}

export const outline = (points: [number, number][], smooth = false) => {
  const v = points.map(([x, y]) => new THREE.Vector2(x, y))
  if (!smooth) return new THREE.Shape(v)
  const curve = new THREE.CatmullRomCurve3(v.map((p) => new THREE.Vector3(p.x, p.y, 0)), true)
  return new THREE.Shape(curve.getPoints(points.length * 6).map((p) => new THREE.Vector2(p.x, p.y)))
}
