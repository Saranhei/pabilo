/** La escena principal: mesa, luces, cámara y manos. Una sola para toda la app. */
import * as THREE from 'three'
import type { Candle } from '../domain/candle'
import type { SkyEvent } from '../domain/sky'
import { CandleModel } from './candleModel'
import { roomReflections } from './environment'
import { plasterCanvas } from './roomTextures'
import { Salita } from './salita'
import { softDot, texture, wallCanvas, woodCanvas } from './textures'

/** `mesa`: taller y reloj. `vitrina`: la vela sola, sobre fondo transparente. `salita`: todas juntas en la otra habitación. */
export type StageMode = 'mesa' | 'vitrina' | 'salita'

export type StageProps = {
  mode: StageMode
  /** Algo fijo en el cielo de la salita, para mirarlo sin esperar al azar. */
  sky: SkyEvent | null
  /** Velas de la salita. */
  guests: Candle[]
  candle: Candle | null
  progress: number
  lit: boolean
  /** Terminó un pomodoro: la llama se va de a poco, en vez de apagarse de un soplido. */
  gentle: boolean
  editing: boolean
  selected: string | null
  /** Parte de la pantalla tapada por textos, para centrar la vela en lo que queda libre. */
  inset: { left: number; right: number; top: number; bottom: number }
}
export type StageEvents = {
  select: (id: string | null) => void
  moveTopper: (id: string, x: number, z: number) => void
  moveSticker: (id: string, angle: number, y: number) => void
  /** Un toque corto en la vitrina: sobre la vela o afuera. */
  tap: (onCandle: boolean) => void
  /** En la salita, qué vela se está señalando y dónde va su globito. */
  point: (at: { id: string; x: number; y: number } | null) => void
}

const PITCH = { min: 0.04, max: 1.35, start: 0.36 }
const AURORA = new THREE.Color('#7dffc0')
const ZOOM = { min: 0.5, max: 1.5 }
type Drag = { kind: 'spin' } | { kind: 'topper' | 'sticker'; id: string; dx: number; dy: number }
type Puff = { sprite: THREE.Sprite; age: number; life: number; vx: number; seed: number; size: number; strength: number }

export class Stage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.3, 240)
  private model = new CandleModel(() => {
    this.changed = true
    this.wake()
  })
  private clock = new THREE.Timer()
  private time = 0
  private props: StageProps = {
    mode: 'mesa', guests: [], sky: null,
    candle: null, progress: 0, lit: false, gentle: false, editing: false, selected: null, inset: { left: 0, right: 0, top: 0, bottom: 0 },
  }
  private yaw = -0.25
  private yawSpeed = 0
  private pitch = PITCH.start
  private zoom = 1
  private frame = 0
  private awakeUntil = 0
  private lastRender = 0
  private pointers = new Map<number, { x: number; y: number }>()
  private pinch = 0
  private drag: Drag | null = null
  private travelled = 0
  private ray = new THREE.Raycaster()
  private halo: THREE.Sprite
  private puffs: Puff[] = []
  private dot = softDot()
  private smoke = 0
  private nextPuff = 0
  private wasLit = false
  private changed = true
  private room = new THREE.Group()
  private salita: Salita | null = null
  private pointed: string | null = null
  /** En la vitrina la cera sube o baja de a poco cuando se cambia entre llena y como está. */
  private shownProgress = 0
  private backdrop = new THREE.Color('#121a18')
  private calm = matchMedia('(prefers-reduced-motion: reduce)')
  private observer: ResizeObserver
  private size = { w: 1, h: 1 }
  private key: THREE.DirectionalLight
  private cleanup: (() => void)[] = []

  constructor(private canvas: HTMLCanvasElement, private events: StageEvents) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false // se recalcula solo si algo se movió: ver render()
    this.renderer.setClearColor(0x000000, 0)
    this.scene.background = this.backdrop
    this.scene.environment = roomReflections(this.renderer)
    this.scene.environmentIntensity = 0.5

    this.key = new THREE.DirectionalLight('#ffdcb0', 1.5)
    this.key.position.set(-3.2, 5.4, 3.6)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(2048, 2048)
    this.key.shadow.radius = 5
    this.key.shadow.bias = -0.0015
    this.key.shadow.normalBias = 0.03
    Object.assign(this.key.shadow.camera, { left: -2.6, right: 2.6, top: 3, bottom: -2.2, near: 1, far: 14 })
    this.scene.add(this.key, new THREE.HemisphereLight('#a9bdb0', '#3a1f16', 0.5), this.model.group, this.model.light)

    this.buildRoom()
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: '#ff9a3c', blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 }))
    this.halo.renderOrder = 6
    this.scene.add(this.halo)
    for (let i = 0; i < 22; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, transparent: true, depthWrite: false, opacity: 0 }))
      sprite.visible = false
      sprite.renderOrder = 7
      this.scene.add(sprite)
      this.puffs.push({ sprite, age: 0, life: 0, vx: 0, seed: i * 1.7, size: 1, strength: 0 })
    }

    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas.parentElement ?? canvas)
    this.listen()
    this.wake()
    this.loop()
  }

  private buildRoom() {
    const wood = texture(woodCanvas())
    const table = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 14), new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: 2.2, roughness: 0.6 }))
    wood.repeat.set(1.7, 1.9)
    wood.wrapT = THREE.RepeatWrapping
    wood.wrapS = THREE.RepeatWrapping
    table.position.set(0, -0.2, 4.2)
    table.receiveShadow = true
    const plaster = texture(plasterCanvas())
    plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping
    plaster.repeat.set(4, 2.7)
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), new THREE.MeshStandardMaterial({ map: texture(wallCanvas()), bumpMap: plaster, bumpScale: 1, roughness: 0.92 }))
    wall.position.set(0, 4, -2.7)
    this.room.add(table, wall)
    this.scene.add(this.room)
  }

  set(props: StageProps) {
    const moved = props.mode !== this.props.mode
    const fresh = moved || props.candle?.id !== this.props.candle?.id
    const { sky } = this.props
    this.props = props
    if (moved || props.sky !== sky) this.enter(props.mode)
    if (this.salita && props.mode === 'salita') this.salita.set(props.guests, this.time)
    this.model.group.visible = props.candle !== null && props.mode !== 'salita'
    if (fresh || props.mode !== 'vitrina') this.shownProgress = props.progress
    if (props.candle) this.model.update(props.candle, this.shownProgress, props.editing ? props.selected : null)
    if (fresh) {
      this.yaw = props.mode === 'salita' ? 0 : -0.25
      this.yawSpeed = 0
      this.pitch = this.startPitch
      this.zoom = 1
      this.wasLit = props.lit
      this.smoke = 0
      this.puffs.forEach((p) => (p.sprite.visible = false))
      this.model.snapFlame(props.lit)
    }
    this.wake()
  }

  private enter(mode: StageMode) {
    if (mode === 'salita') {
      if (!this.salita) {
        this.salita = new Salita(this.dot, () => (this.changed = true))
        this.scene.add(this.salita.group)
      }
      this.salita.begin(this.time, this.props.sky)
    } else this.salita?.leave()
    if (this.salita) this.salita.group.visible = mode === 'salita'
    this.room.visible = mode === 'mesa'
    this.scene.background = mode === 'vitrina' ? null : this.backdrop
    this.halo.material.opacity = 0
    this.point(null)
    this.changed = true
  }

  private get startPitch() {
    return { mesa: PITCH.start, vitrina: 0.26, salita: 0.36 }[this.props.mode]
  }

  /** Dibuja durante un rato; después se duerme hasta que algo cambie, para cuidar la batería. */
  wake() {
    this.awakeUntil = performance.now() + 700
  }

  faceFront() {
    this.yaw = Math.round(this.yaw / (Math.PI * 2)) * Math.PI * 2
    this.pitch = this.startPitch
    this.zoom = 1
    this.yawSpeed = 0
    this.wake()
  }

  nudge(yaw: number, pitch: number) {
    this.yaw += yaw
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitch, PITCH.min, PITCH.max)
    this.wake()
  }

  /** Ángulo del frasco que ahora mira a la persona: ahí se pega un sticker nuevo. */
  get frontAngle() {
    return -this.yaw
  }

  private resize() {
    const box = (this.canvas.parentElement ?? this.canvas).getBoundingClientRect()
    if (box.width < 2 || box.height < 2) return
    this.size = { w: Math.round(box.width), h: Math.round(box.height) }
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.setSize(this.size.w, this.size.h, false)
    this.wake()
    this.render(0)
  }

  private placeCamera() {
    const { w, h } = this.size
    const { left, right, top, bottom } = this.props.inset
    const freeW = Math.max(120, w - left - right)
    const freeH = Math.max(120, h - top - bottom)
    const party = this.props.mode === 'salita' ? this.salita : null
    const r = party?.radius ?? 0
    // La mesita se ve más alta cuanto más de arriba se la mira.
    const tall = party ? party.viewHeight + 2 * r * Math.sin(this.pitch) : this.model.shape.height
    const wide = party ? 2 * r + 0.3 : this.model.shape.kind === 'taza' ? 3.3 : 2.7
    const tan = Math.tan((this.camera.fov * Math.PI) / 360)
    // La vela tiene que entrar en el rectángulo libre, a lo alto y a lo ancho.
    const byHeight = ((tall + 1.15) * h) / freeH / (2 * tan)
    const byWidth = (wide * h) / freeW / (2 * tan)
    const d = Math.max(byHeight, byWidth) * this.zoom + 0.9 + r * 0.55
    const center = party ? party.viewCenter : tall * 0.5 + 0.16
    this.camera.position.set(0, center + Math.sin(this.pitch) * d, Math.cos(this.pitch) * d)
    this.camera.lookAt(0, center, 0)
    this.camera.aspect = w / h
    this.camera.setViewOffset(w, h, (right - left) / 2, (bottom - top) / 2, w, h)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop)
    const now = performance.now()
    const busy = this.props.lit || this.model.burning || this.props.mode === 'salita' || now < this.awakeUntil || Math.abs(this.yawSpeed) > 0.02 || this.smoke > 0 || this.puffs.some((p) => p.sprite.visible)
    if (!busy) return
    // Una vela que solo arde se dibuja a 30 por segundo: se ve igual y gasta la mitad.
    if (now >= this.awakeUntil && now - this.lastRender < 31) return
    this.lastRender = now
    this.clock.update(now)
    this.render(Math.min(0.1, this.clock.getDelta()))
  }

  private render(dt: number) {
    this.time += dt
    if (!this.drag && this.yawSpeed) {
      this.yaw += this.yawSpeed * dt
      this.yawSpeed *= Math.exp(-dt * 3.2)
      if (Math.abs(this.yawSpeed) < 0.02) this.yawSpeed = 0
    }
    if (this.props.mode === 'salita') return this.renderSalita(dt)
    const gap = this.props.progress - this.shownProgress
    if (gap !== 0 && this.props.candle) {
      const step = this.calm.matches ? 1 : dt / 1.3
      this.shownProgress = Math.abs(gap) <= step ? this.props.progress : this.shownProgress + Math.sign(gap) * step
      this.model.update(this.props.candle, this.shownProgress)
    }
    if (this.model.group.rotation.y !== this.yaw || this.changed) this.renderer.shadowMap.needsUpdate = true
    this.changed = false
    this.model.group.rotation.y = this.yaw
    this.placeCamera()
    const life = this.model.animate(this.time, dt, this.props.lit, this.camera, this.calm.matches, this.props.gentle ? 7 : 0.8)
    // Con la vela encendida baja la luz del cuarto.
    this.fitShadows(0)
    this.key.color.set('#ffdcb0')
    this.key.intensity = 1.5 - 1.0 * life
    this.scene.environmentIntensity = 0.5 - 0.22 * life
    this.model.flamePosition(this.halo.position)
    this.halo.scale.setScalar(2.9)
    this.halo.material.opacity = 0.34 * life
    this.animateAir(dt, life)
    this.renderer.render(this.scene, this.camera)
  }

  private renderSalita(dt: number) {
    const party = this.salita!
    if (this.changed || Math.abs(this.yawSpeed) > 0 || this.drag) this.renderer.shadowMap.needsUpdate = true
    this.changed = false
    this.placeCamera()
    const light = party.animate(this.time, dt, this.yaw, this.camera, this.calm.matches)
    this.fitShadows(party.radius)
    this.key.intensity = 1.05 - 0.3 * light
    this.scene.environmentIntensity = 0.4 - 0.06 * light
    // La aurora también tiñe la habitación.
    this.key.color.set('#ffdcb0').lerp(AURORA, party.aurora * 0.5)
    // Una sola luz por todas las llamas: con una por vela, los celulares no llegan.
    const flicker = this.calm.matches ? 1 : 0.95 + 0.05 * Math.sin(this.time * 7.1) * Math.sin(this.time * 3.3)
    // Adelante y no muy arriba, para que alumbre las etiquetas.
    this.model.light.position.set(0, 1.9, party.radius * 0.72)
    this.model.light.intensity = light * flicker * (7 + party.radius * 2.6)
    this.halo.material.opacity = 0
    this.renderer.render(this.scene, this.camera)
  }

  private shadowRadius = 0
  /** Agranda la zona con sombras para que entre la mesita, o la vuelve a la de una vela sola. */
  private fitShadows(r: number) {
    if (this.shadowRadius === r) return
    this.shadowRadius = r
    const cam = this.key.shadow.camera
    Object.assign(cam, r > 0 ? { left: -r - 1, right: r + 1, top: r + 1.5, bottom: -r - 1 } : { left: -2.6, right: 2.6, top: 3, bottom: -2.2 })
    cam.near = r > 0 ? -r : 1
    cam.far = 14 + r
    cam.updateProjectionMatrix()
    this.renderer.shadowMap.needsUpdate = true
  }

  private point(id: string | null) {
    if (id === null && this.pointed === null) return
    this.pointed = id
    const at = id ? this.salita?.above(id) : null
    if (!id || !at) return this.events.point(null)
    at.project(this.camera)
    this.events.point({ id, x: ((at.x + 1) / 2) * this.size.w, y: ((1 - at.y) / 2) * this.size.h })
  }

  private hover(e: PointerEvent) {
    this.aim(e.clientX, e.clientY)
    const id = this.salita?.pick(this.ray.ray)?.id ?? null
    if (id !== this.pointed) this.point(id)
  }

  private animateAir(dt: number, life: number) {
    // El humo sale cuando la llama ya casi no está.
    const alight = this.props.lit || life > 0.1
    if (this.wasLit && !alight) this.smoke = 2.6
    this.wasLit = alight
    this.smoke = Math.max(0, this.smoke - dt)
    this.nextPuff -= dt
    const scents = this.props.lit && !this.calm.matches ? this.model.scentColors() : []
    if (this.nextPuff <= 0 && (this.smoke > 0 || scents.length > 0)) {
      const p = this.puffs.find((q) => !q.sprite.visible)
      const smoking = this.smoke > 0
      if (p) {
        this.model.flamePosition(p.sprite.position)
        p.sprite.position.y += smoking ? -0.06 : 0.4
        p.sprite.position.x += smoking ? 0 : (Math.random() - 0.5) * 0.9
        p.sprite.material.color.set(smoking ? '#cfc8bd' : scents[Math.floor(Math.random() * scents.length)])
        p.sprite.visible = true
        p.age = 0
        p.life = smoking ? 2.4 : 5.5
        p.size = smoking ? 0.5 : 1.0
        p.strength = smoking ? 0.3 * (this.smoke / 2.6) : 0.085
        p.vx = (Math.random() - 0.5) * 0.12
      }
      this.nextPuff = smoking ? 0.13 : 0.55
    }
    for (const p of this.puffs) {
      if (!p.sprite.visible) continue
      p.age += dt
      const t = p.age / p.life
      if (t >= 1) {
        p.sprite.visible = false
        continue
      }
      p.sprite.position.y += dt * (0.52 - t * 0.2)
      p.sprite.position.x += dt * (p.vx + Math.sin(p.age * 2.1 + p.seed) * 0.13)
      p.sprite.scale.setScalar(p.size * (0.12 + t * 0.95))
      p.sprite.material.opacity = Math.sin(Math.PI * Math.sqrt(t)) * p.strength
    }
  }

  // ---------- Manos ----------
  private listen() {
    const on = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      this.canvas.addEventListener(type, f, o)
      this.cleanup.push(() => this.canvas.removeEventListener(type, f, o))
    }
    on('pointerdown', this.down)
    on('pointermove', this.move)
    on('pointerup', this.up)
    on('pointercancel', this.up)
    on('pointerleave', (e) => e.pointerType === 'mouse' && this.pointers.size === 0 && this.point(null))
    on('dblclick', () => this.faceFront())
    on('wheel', (e) => {
      e.preventDefault()
      this.setZoom(this.zoom * Math.exp(e.deltaY * 0.0011))
    }, { passive: false })
    on('keydown', (e) => {
      const step = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key]
      if (!step) return
      e.preventDefault()
      this.nudge(step[0], step[1])
    })
  }

  private setZoom(z: number) {
    this.zoom = THREE.MathUtils.clamp(z, ZOOM.min, ZOOM.max)
    this.wake()
  }

  private aim(x: number, y: number) {
    const box = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera)
  }

  private down = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    this.travelled = 0
    this.yawSpeed = 0
    if (this.pointers.size === 2) {
      this.drag = null
      this.pinch = this.spread()
      return
    }
    if (this.pointers.size > 2) return
    this.drag = { kind: 'spin' }
    if (!this.props.editing) return
    this.aim(e.clientX, e.clientY)
    const hit = this.ray.intersectObjects(this.model.pickable, false)[0]
    if (!hit) return
    const { topper, sticker } = hit.object.userData as { topper?: string; sticker?: string }
    const id = topper ?? sticker
    if (!id) return
    const kind = topper ? 'topper' : 'sticker'
    const at = kind === 'topper' ? this.onWax() : this.onJar()
    const c = this.props.candle!
    const t = c.toppers.find((q) => q.id === id)
    const s = c.stickers.find((q) => q.id === id)
    // Se agarra de donde la tocaste: la pieza no salta al dedo.
    const dx = at ? (t ? t.x - at[0] : s ? s.angle - at[0] : 0) : 0
    const dy = at ? (t ? t.z - at[1] : s ? s.y - at[1] : 0) : 0
    this.drag = { kind, id, dx, dy }
    this.events.select(id)
  }

  private move = (e: PointerEvent) => {
    const last = this.pointers.get(e.pointerId)
    if (!last) {
      if (this.props.mode === 'salita') this.hover(e)
      return
    }
    const dx = e.clientX - last.x
    const dy = e.clientY - last.y
    last.x = e.clientX
    last.y = e.clientY
    this.travelled += Math.abs(dx) + Math.abs(dy)
    this.wake()
    if (this.pointers.size === 2) {
      const now = this.spread()
      if (this.pinch > 0) this.setZoom((this.zoom * this.pinch) / now)
      this.pinch = now
      return
    }
    if (!this.drag) return
    if (this.drag.kind === 'spin') {
      if (this.travelled >= 5) this.point(null)
      const turn = dx * 0.0085
      this.yaw += turn
      this.yawSpeed = turn * 32
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.006, PITCH.min, PITCH.max)
      return
    }
    if (this.travelled < 5) return
    this.aim(e.clientX, e.clientY)
    if (this.drag.kind === 'topper') {
      const at = this.onWax()
      if (!at) return
      const p = CandleModel.clampTopper(at[0] + this.drag.dx, at[1] + this.drag.dy)
      this.events.moveTopper(this.drag.id, p.x, p.z)
    } else {
      const at = this.onJar()
      if (at) this.events.moveSticker(this.drag.id, at[0] + this.drag.dx, this.model.clampStickerY(at[1] + this.drag.dy))
    }
  }

  private up = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId)
    this.pinch = 0
    if (this.pointers.size > 0) return
    if (this.drag?.kind === 'spin' && this.travelled < 5 && e.type === 'pointerup') {
      if (this.props.editing) this.events.select(null)
      if (this.props.mode === 'salita') this.hover(e)
      if (this.props.mode === 'vitrina') {
        this.aim(e.clientX, e.clientY)
        this.events.tap(this.ray.intersectObjects(this.model.jarMeshes, false).length > 0)
      }
    }
    this.drag = null
    this.wake()
  }

  private spread() {
    const [a, b] = [...this.pointers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  /** Dónde toca el rayo la superficie de la cera, en radios. */
  private onWax(): [number, number] | null {
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.model.level)
    const p = this.ray.ray.intersectPlane(plane, new THREE.Vector3())
    if (!p) return null
    this.model.group.worldToLocal(p)
    const r = this.model.surfaceRadius
    return [p.x / r, p.z / r]
  }

  /** Dónde toca el frasco: ángulo y altura. */
  private onJar(): [number, number] | null {
    const hit = this.ray.intersectObjects(this.model.jarMeshes, false)[0]
    if (!hit) return null
    const p = this.model.group.worldToLocal(hit.point.clone())
    return [Math.atan2(p.x, p.z), p.y]
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.cleanup.forEach((f) => f())
    this.model.dispose()
    this.salita?.clear()
    this.renderer.dispose()
  }
}
