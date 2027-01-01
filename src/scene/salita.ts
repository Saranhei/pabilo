/** La salita: otra habitación, con una mesita redonda donde arden juntas las velas terminadas. No mide nada. */
import * as THREE from 'three'
import type { Candle } from '../domain/candle'
import type { SkyEvent } from '../domain/sky'
import { CandleModel } from './candleModel'
import { Night } from './night'
import { doilyCanvas, linenCanvas, rugCanvas, wallpaperCanvas } from './roomTextures'
import { texture, woodCanvas } from './textures'

/** Las velas son chicas al lado de la mesita. */
const SCALE = 0.56
const GAP = 2.95 * SCALE
/** Cada cuánto aparece y se prende la siguiente. Armarlas de a una también evita que la pantalla se trabe. */
const STAGGER = 0.38

/** Lugares en panal, del centro hacia afuera; con pocas velas se centran entre ellas. */
const places = (n: number) => {
  const all: [number, number][] = []
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) all.push([GAP * (q + r / 2), GAP * r * 0.9])
  all.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || b[1] - a[1] || a[0] - b[0])
  const used = all.slice(0, n)
  const cx = used.reduce((s, p) => s + p[0], 0) / n
  const cz = used.reduce((s, p) => s + p[1], 0) / n
  return used.map(([x, z]): [number, number] => [x - cx, z - cz])
}

type Guest = { candle: Candle; model: CandleModel; halo: THREE.Sprite; x: number; z: number; bornAt: number }

export class Salita {
  readonly group = new THREE.Group()
  /** Radio de la mesita: crece con la cantidad de velas. */
  radius = 3
  private room = new THREE.Group()
  private table = new THREE.Group()
  private guests: Guest[] = []
  private waiting: { candle: Candle; x: number; z: number }[] = []
  private next = 0
  private key = ''
  private haloMat: THREE.SpriteMaterial
  private night = new Night(4.8, 6)
  private turning: THREE.Object3D[] = [] // gira junto con las velas
  private flies: THREE.Sprite[] = []

  constructor(dot: THREE.Texture, private onChange: () => void) {
    this.haloMat = new THREE.SpriteMaterial({ map: dot, color: '#ff9a3c', blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true })
    this.buildRoom()
    this.group.add(this.room, this.table)
    for (let i = 0; i < 9; i++) {
      const fly = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#dcff6a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }))
      fly.scale.setScalar(0.2)
      fly.renderOrder = 998
      this.flies.push(fly)
      this.group.add(fly)
    }
  }

  /** Está hecha para una mesita de radio 4; después se agranda entera. */
  private buildRoom() {
    const mapped = (el: HTMLCanvasElement, rx = 1, ry = 1) => {
      const t = texture(el)
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(rx, ry)
      return t
    }
    const solid = (map: THREE.Texture, bumpScale: number, roughness: number) =>
      new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale, roughness })
    const add = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(g, m)
      mesh.position.set(x, y, z)
      mesh.receiveShadow = true
      this.room.add(mesh)
      return mesh
    }

    const topWood = mapped(woodCanvas(1536, 1536, 5, [126, 84, 56]))
    const darkWood = mapped(woodCanvas(1024, 512, 2, [84, 52, 38]), 2, 1)
    const top = add(new THREE.CylinderGeometry(4, 3.9, 0.26, 96), [solid(mapped(woodCanvas(1024, 256, 1, [110, 70, 46]), 6, 1), 2, 0.55), solid(topWood, 2.6, 0.5), solid(darkWood, 1, 0.8)], 0, -0.13)
    const lace = texture(doilyCanvas())
    const doily = new THREE.Mesh(
      new THREE.CircleGeometry(2.35, 72).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: lace, bumpMap: lace, bumpScale: 1.5, roughness: 1, alphaTest: 0.5, alphaToCoverage: true, color: '#d9cbb4' }),
    )
    doily.position.y = 0.016
    doily.receiveShadow = true
    this.turning.push(top, doily)
    this.room.add(doily)
    const turned = new THREE.LatheGeometry([[1.7, -3.2], [1.72, -3.05], [1.2, -2.9], [0.5, -2.6], [0.42, -2.2], [0.66, -1.8], [0.7, -1.5], [0.4, -1.2], [0.36, -0.8], [0.9, -0.3], [1.1, -0.26]].map(([x, y]) => new THREE.Vector2(x, y)), 40)
    add(turned, solid(darkWood, 2, 0.6))

    // Pared: empapelado arriba, madera abajo.
    add(new THREE.PlaneGeometry(64, 22), solid(mapped(wallpaperCanvas(), 9, 3.1), 1.6, 0.95), 0, 10.2, -7)
    const panel = mapped(woodCanvas(1024, 1024, 8, [96, 56, 42]), 2, 9)
    panel.rotation = Math.PI / 2
    add(new THREE.BoxGeometry(64, 2.7, 0.2), solid(panel, 3, 0.7), 0, -1.9, -6.95)
    add(new THREE.BoxGeometry(64, 0.26, 0.42), solid(darkWood, 2, 0.6), 0, -0.5, -6.86)
    add(new THREE.PlaneGeometry(64, 40).rotateX(-Math.PI / 2), solid(mapped(woodCanvas(1024, 1024, 8, [92, 62, 48]), 4, 3), 2.6, 0.66), 0, -3.2, 10)
    const weave = texture(rugCanvas())
    add(new THREE.CircleGeometry(6.6, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: weave, bumpMap: weave, bumpScale: 4, roughness: 1, alphaTest: 0.4 }), 0, -3.15)

    this.buildWindow(darkWood)
  }

  private buildWindow(wood: THREE.Texture) {
    const pane = new THREE.Group()
    pane.add(this.night.mesh)
    const frame = new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 2, roughness: 0.62 })
    for (const [w, h, d, x, y] of [
      [5.3, 0.3, 0.3, 0, 3.02], [6, 0.26, 0.46, 0, -3.02], [5.5, 0.34, 0.24, 0, -3.3], [0.3, 6.1, 0.3, -2.5, 0], [0.3, 6.1, 0.3, 2.5, 0], [0.13, 5.9, 0.16, 0, 0], [4.8, 0.13, 0.16, 0, 0.75],
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frame)
      bar.position.set(x, y, 0.1)
      bar.castShadow = bar.receiveShadow = true
      pane.add(bar)
    }
    // Cortinas de lino, recogidas a los costados.
    const linen = texture(linenCanvas('#a8804f'))
    linen.wrapS = linen.wrapT = THREE.RepeatWrapping
    linen.repeat.set(3, 9)
    const cloth = new THREE.MeshStandardMaterial({ map: linen, bumpMap: linen, bumpScale: 2, roughness: 1, side: THREE.DoubleSide })
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1, 1, 60, 40)
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5
        const v = p.getY(i) + 0.5
        const tie = Math.exp(-(((v - 0.42) / 0.17) ** 2)) // donde la agarra el lazo
        const width = 1.75 - tie * 0.95
        p.setXYZ(i, side * (3.5 - u * width), (v - 0.5) * 7.9, 0.5 + Math.sin(u * 30 + v * 1.5) * 0.075 * (1 - tie * 0.4) + Math.sin(u * 13) * 0.05)
      }
      g.computeVertexNormals()
      const curtain = new THREE.Mesh(g, cloth)
      curtain.receiveShadow = true
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.075, 10, 28).scale(1, 0.5, 0.7), new THREE.MeshStandardMaterial({ color: '#8d3a3c', roughness: 0.9 }))
      knot.position.set(side * 3.09, -0.63, 0.5)
      pane.add(curtain, knot)
    }
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 8.2, 14).rotateZ(Math.PI / 2), frame)
    rod.position.set(0, 3.95, 0.52)
    pane.add(rod)
    for (const x of [-4.15, 4.15]) {
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), frame)
      end.position.set(x, 3.95, 0.52)
      pane.add(end)
    }
    pane.position.set(0, 3.75, -6.85)
    this.room.add(pane)
  }

  /** Cada visita es otra noche. */
  begin(time: number, sky: SkyEvent | null) {
    this.night.begin(time, sky)
  }

  get aurora() {
    return this.night.level.aurora
  }
  /** Lo que tiene que entrar en pantalla a lo alto, además de la mesa: hasta el barral de las cortinas. */
  get viewHeight() {
    return this.radius * 1.5
  }
  get viewCenter() {
    return this.radius * 0.6
  }

  set(candles: Candle[], time: number) {
    const key = candles.map((c) => c.id).join()
    if (key === this.key) return
    this.key = key
    this.clear()
    if (candles.length === 0) return
    const spots = places(candles.length)
    this.radius = Math.max(2.1, ...spots.map((p) => Math.hypot(...p))) + 1.3
    this.room.scale.setScalar(this.radius / 4)
    // De atrás para adelante: así el vidrio de adelante se dibuja último.
    this.waiting = candles.map((candle, i) => ({ candle, x: spots[i][0], z: spots[i][1] })).sort((a, b) => a.z - b.z)
    this.next = time + 0.25
  }

  private welcome(time: number) {
    const guest = this.waiting.shift()
    if (!guest) return
    this.next = time + STAGGER
    const model = new CandleModel(this.onChange)
    model.update(guest.candle, 0)
    model.group.scale.setScalar(SCALE)
    model.group.position.set(guest.x, 0.02, guest.z)
    model.group.traverse((o) => (o.renderOrder += this.guests.length * 10))
    const halo = new THREE.Sprite(this.haloMat.clone())
    halo.renderOrder = 999
    halo.scale.setScalar(2.6 * SCALE)
    this.table.add(model.group)
    this.group.add(halo)
    this.guests.push({ ...guest, model, halo, bornAt: time })
  }

  /** Devuelve cuánta luz hay en total, de 0 a 1. */
  animate(time: number, dt: number, yaw: number, camera: THREE.Camera, calm: boolean) {
    if (this.waiting.length > 0 && time >= this.next) this.welcome(time)
    this.table.rotation.y = yaw
    this.turning.forEach((m) => (m.rotation.y = yaw))
    this.table.updateMatrixWorld()
    let total = 0
    this.guests.forEach((g, i) => {
      // Cada llama va a su ritmo.
      const life = g.model.animate(time + i * 7.3, dt, time > g.bornAt + 0.3, camera, calm)
      g.model.flamePosition(g.halo.position)
      g.halo.material.opacity = 0.22 * life
      total += life
    })
    const light = total / Math.max(1, this.guests.length + this.waiting.length)
    this.night.animate(time, dt, light, calm)
    this.flutter(time)
    return light
  }

  /** Cuando hay luciérnagas afuera, unas pocas se meten en la salita. */
  private flutter(time: number) {
    const level = this.night.level.luciernagas
    const k = this.radius / 4
    this.flies.forEach((fly, i) => {
      const a = i * 2.4
      const pulse = Math.max(0, Math.sin(time * (0.9 + i * 0.07) + a * 3)) ** 1.5
      fly.visible = level > 0.01
      fly.material.opacity = pulse * level * 0.95
      fly.position.set(
        (Math.sin(time * 0.19 + a) * 3.6 + Math.sin(time * 0.83 + a * 2) * 0.5) * k,
        (2.3 + Math.sin(time * 0.27 + a * 1.7) * 1.2 + Math.sin(time * 1.1 + a) * 0.16) * k,
        (-2.6 + Math.cos(time * 0.23 + a * 1.3) * 2.6) * k,
      )
    })
  }

  /** Qué vela toca el rayo. Alcanza con una caja por vela. */
  pick(ray: THREE.Ray): Candle | null {
    const local = ray.clone().applyMatrix4(this.table.matrixWorld.clone().invert())
    const box = new THREE.Box3()
    const hit = new THREE.Vector3()
    let best: Candle | null = null
    let near = Infinity
    for (const g of this.guests) {
      box.min.set(g.x - 1.05 * SCALE, 0, g.z - 1.05 * SCALE)
      box.max.set(g.x + 1.05 * SCALE, g.model.shape.height * SCALE, g.z + 1.05 * SCALE)
      if (!local.intersectBox(box, hit)) continue
      const d = hit.distanceTo(local.origin)
      if (d < near) {
        near = d
        best = g.candle
      }
    }
    return best
  }

  /** Punto justo arriba del frasco, para colgar ahí el globito. */
  above(id: string) {
    const g = this.guests.find((q) => q.candle.id === id)
    return g ? this.table.localToWorld(new THREE.Vector3(g.x, g.model.shape.height * SCALE + 0.1, g.z)) : null
  }

  clear() {
    for (const g of this.guests) {
      g.model.dispose()
      g.model.group.removeFromParent()
      g.halo.material.dispose()
      g.halo.removeFromParent()
    }
    this.guests = []
    this.waiting = []
  }

  leave() {
    this.key = ''
    this.clear()
  }
}
