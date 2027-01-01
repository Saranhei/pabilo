/** La salita: otra habitación, con una mesita redonda donde arden juntas las velas terminadas. No mide nada. */
import * as THREE from 'three'
import type { Candle } from '../domain/candle'
import { random } from './builder'
import { CandleModel } from './candleModel'
import { canvas } from './paper'
import { texture, wallCanvas, woodCanvas } from './textures'

const GAP = 2.75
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

const windowCanvas = () => {
  const [el, ctx] = canvas(640, 800)
  const sky = ctx.createLinearGradient(0, 0, 0, 800)
  sky.addColorStop(0, '#0d1730')
  sky.addColorStop(1, '#3a3f66')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 640, 800)
  const rnd = random(19)
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255,244,214,${0.25 + rnd() * 0.7})`
    ctx.beginPath()
    ctx.arc(rnd() * 640, rnd() * 620, 0.8 + rnd() * 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#f5e7bd'
  ctx.beginPath()
  ctx.arc(450, 190, 62, 0.4, Math.PI * 2 - 1.2)
  ctx.arc(478, 168, 52, Math.PI * 2 - 1.35, 0.62, true)
  ctx.fill()
  ctx.fillStyle = '#141a30'
  ctx.beginPath()
  ctx.moveTo(0, 800)
  for (let x = 0; x <= 640; x += 20) ctx.lineTo(x, 690 - 46 * Math.sin(x * 0.011) - 16 * Math.sin(x * 0.043))
  ctx.lineTo(640, 800)
  ctx.fill()
  return el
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

  constructor(dot: THREE.Texture, private onChange: () => void) {
    this.haloMat = new THREE.SpriteMaterial({ map: dot, color: '#ff9a3c', blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true })
    this.buildRoom()
    this.group.add(this.room, this.table)
  }

  /** Está hecha para una mesita de radio 4; después se agranda entera. */
  private buildRoom() {
    const wood = texture(woodCanvas(1024, 1024, 4, [120, 78, 52]))
    const top = new THREE.Mesh(new THREE.CylinderGeometry(4, 3.9, 0.26, 72), [
      new THREE.MeshStandardMaterial({ color: '#5a3523', roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: '#2c1810' }),
    ])
    top.position.y = -0.13
    top.receiveShadow = true
    top.name = 'tapa'
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.5, 3, 24), new THREE.MeshStandardMaterial({ color: '#4a2b1d', roughness: 0.7 }))
    leg.position.y = -1.7
    const wallMap = texture(wallCanvas('#7d4a52'))
    wallMap.wrapS = wallMap.wrapT = THREE.RepeatWrapping
    wallMap.repeat.set(3, 1.4)
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshStandardMaterial({ map: wallMap, roughness: 0.95 }))
    wall.position.set(0, 9, -7)
    const floorMap = texture(woodCanvas(1024, 1024, 9, [70, 46, 40]))
    floorMap.wrapS = floorMap.wrapT = THREE.RepeatWrapping
    floorMap.repeat.set(4, 3)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.8 }))
    floor.position.set(0, -3.2, 10)
    const rug = new THREE.Mesh(new THREE.CircleGeometry(6.4, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#27464a', roughness: 1 }))
    rug.position.y = -3.17
    const edge = new THREE.Mesh(new THREE.RingGeometry(5.5, 5.8, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c79f6b', roughness: 1 }))
    edge.position.y = -3.15
    // La ventana: el cielo brilla por su cuenta, no depende de las velas.
    const frame = new THREE.MeshStandardMaterial({ color: '#4b2c22', roughness: 0.7 })
    const pane = new THREE.Group()
    pane.add(new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.4), new THREE.MeshBasicMaterial({ map: texture(windowCanvas()) })))
    for (const [w, h, x, y] of [[4.9, 0.28, 0, 2.75], [5.2, 0.36, 0, -2.75], [0.28, 5.6, -2.3, 0], [0.28, 5.6, 2.3, 0], [0.14, 5.4, 0, 0], [4.4, 0.14, 0, 0.5]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), frame)
      bar.position.set(x, y, 0.05)
      pane.add(bar)
    }
    pane.position.set(0, 3.5, -6.9)
    this.room.add(top, leg, wall, floor, rug, edge, pane)
  }

  set(candles: Candle[], time: number) {
    const key = candles.map((c) => c.id).join()
    if (key === this.key) return
    this.key = key
    this.clear()
    if (candles.length === 0) return
    const spots = places(candles.length)
    this.radius = Math.max(2.3, ...spots.map((p) => Math.hypot(...p))) + 1.45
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
    model.group.position.set(guest.x, 0, guest.z)
    model.group.traverse((o) => (o.renderOrder += this.guests.length * 10))
    const halo = new THREE.Sprite(this.haloMat.clone())
    halo.renderOrder = 999
    halo.scale.setScalar(2.5)
    this.table.add(model.group)
    this.group.add(halo)
    this.guests.push({ ...guest, model, halo, bornAt: time })
  }

  /** Devuelve cuánta luz hay en total, de 0 a 1. */
  animate(time: number, dt: number, yaw: number, camera: THREE.Camera, calm: boolean) {
    if (this.waiting.length > 0 && time >= this.next) this.welcome(time)
    this.table.rotation.y = yaw
    const tapa = this.room.getObjectByName('tapa')
    if (tapa) tapa.rotation.y = yaw
    this.table.updateMatrixWorld()
    let total = 0
    this.guests.forEach((g, i) => {
      // Cada llama va a su ritmo.
      const life = g.model.animate(time + i * 7.3, dt, time > g.bornAt + 0.3, camera, calm)
      g.model.flamePosition(g.halo.position)
      g.halo.material.opacity = 0.22 * life
      total += life
    })
    return total / Math.max(1, this.guests.length + this.waiting.length)
  }

  /** Qué vela toca el rayo. Alcanza con una caja por vela. */
  pick(ray: THREE.Ray): Candle | null {
    const local = ray.clone().applyMatrix4(this.table.matrixWorld.clone().invert())
    const box = new THREE.Box3()
    const hit = new THREE.Vector3()
    let best: Candle | null = null
    let near = Infinity
    for (const g of this.guests) {
      box.min.set(g.x - 1.05, 0, g.z - 1.05)
      box.max.set(g.x + 1.05, g.model.shape.height, g.z + 1.05)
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
    return g ? this.table.localToWorld(new THREE.Vector3(g.x, g.model.shape.height + 0.1, g.z)) : null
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
