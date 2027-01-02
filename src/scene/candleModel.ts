/** La vela completa en 3D. Recibe el modelo de datos y solo rehace la parte que cambió. */
import * as THREE from 'three'
import { SCENTS, TINTS } from '../domain/catalog'
import type { Candle } from '../domain/candle'
import { Builder, ball, tube } from './builder'
import { driedMaterial, flameMaterial, glassMaterial, moldGlow, moldMaterial, setWax, waxMaterial, waxUniforms } from './materials'
import { drawEngraving, drawFlag, drawLabel } from './paper'
import { stickerUrl } from './stickers'
import { innerRadius, JAR_SHAPES, jarGeometry, patchGeometry, sweep, type JarShape } from './surface'
import { texture } from './textures'
import { isMold, topperGeometry } from './toppers'

const smooth = THREE.MathUtils.smoothstep
/** Los adornos se mueven dentro de este radio, para no atravesar el vidrio ni tapar la mecha. */
const TOPPER_REACH = 0.74
const WICK_CLEARANCE = 0.2

const stickerTextures = new Map<string, THREE.Texture>()
const stickerTexture = (kind: Candle['stickers'][number]['kind'], onLoad: () => void) => {
  const known = stickerTextures.get(kind)
  if (known) return known
  const t = new THREE.Texture()
  t.colorSpace = THREE.SRGBColorSpace
  const img = new Image()
  img.onload = () => {
    t.image = img
    t.needsUpdate = true
    onLoad()
  }
  img.src = stickerUrl(kind)
  stickerTextures.set(kind, t)
  return t
}

export class CandleModel {
  readonly group = new THREE.Group()
  readonly light = new THREE.PointLight('#ffa04a', 0, 14, 1.7)
  shape: JarShape = JAR_SHAPES.recto
  level = 1
  private candle: Candle | null = null
  private progress = -1
  private selected: string | null = null
  private keys = { jar: '', wax: '', label: '', top: '', toppers: '', stickers: '' }
  private uniforms = waxUniforms()
  private waxMat = waxMaterial(this.uniforms)
  private flameMat = flameMaterial()
  private jar = new THREE.Group()
  private wax = new THREE.Mesh(new THREE.BufferGeometry(), this.waxMat)
  private film = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({
    transparent: true, opacity: 0.13, roughness: 0.7, depthWrite: false, side: THREE.DoubleSide,
  }))
  private papers = new THREE.Group() // etiqueta y sello
  private stickers = new THREE.Group()
  private surface = new THREE.Group() // todo lo que baja junto con la cera
  private toppers = new THREE.Group()
  private extras = new THREE.Group() // banderín y grabado
  private wick = new THREE.Group()
  private flame = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.56).translate(0, 0.28, 0), this.flameMat)
  private life = 0
  private seal: THREE.Mesh | null = null

  constructor(private onChange: () => void = () => {}) {
    this.wax.receiveShadow = true
    this.wax.castShadow = true
    this.film.renderOrder = 2
    this.flame.renderOrder = 3
    this.flame.visible = false
    this.buildWick()
    this.surface.add(this.wick, this.toppers, this.extras)
    this.group.add(this.jar, this.wax, this.film, this.papers, this.stickers, this.surface)
  }

  private buildWick() {
    const b = new Builder()
    b.add(tube([[0, -0.02, 0], [0.004, 0.07, 0], [0.022, 0.15, 0.004]], 0.012, 10, 7), '#241512')
    b.add(ball(8, 6), '#3a201a', { at: [0.023, 0.152, 0.004], scale: 0.015 })
    const mesh = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))
    this.wick.add(mesh, this.flame)
    this.flame.position.set(0.012, 0.07, 0)
  }

  /** `progress` va de 0 (nueva) a 1 (vacía). */
  update(candle: Candle, progress: number, selected: string | null = null) {
    const changed = (part: keyof CandleModel['keys'], value: unknown) => {
      const key = JSON.stringify(value)
      if (this.keys[part] === key) return false
      this.keys[part] = key
      return true
    }
    const done = candle.session.phase === 'terminada' // el sello se queda aunque la mires llena
    const jar = changed('jar', [candle.jar, candle.tint, JAR_SHAPES[candle.jar].ribbon ? candle.label.color : null])
    if (jar) this.buildJar(candle)
    if (changed('wax', candle.wax)) {
      setWax(this.uniforms, candle.wax)
      ;(this.film.material as THREE.MeshStandardMaterial).color.set(candle.wax.a)
    }
    if (changed('label', [candle.jar, candle.label, candle.scents, candle.purpose, candle.plan.totalMin, done])) this.buildLabel(candle, done)
    if (changed('top', [candle.jar, candle.topText, candle.purpose, candle.label.color, candle.label.font])) this.buildTop(candle)
    if (changed('stickers', [candle.jar, candle.stickers, selected])) this.buildStickers(candle, selected)
    const level = Math.round(progress * 1500)
    const moved = jar || level !== this.progress
    this.candle = candle
    this.selected = selected
    if (moved) {
      this.progress = level
      this.setLevel(progress)
    }
    if (changed('toppers', [candle.toppers, selected]) || moved) this.placeToppers(progress)
    this.onChange()
  }

  private buildJar(c: Candle) {
    disposeChildren(this.jar)
    this.shape = JAR_SHAPES[c.jar]
    const g = jarGeometry(this.shape)
    const tint = TINTS[c.tint]
    if (this.shape.kind === 'vidrio') {
      const back = new THREE.Mesh(g, glassMaterial(tint.glass, c.tint === 'claro', THREE.BackSide))
      const front = new THREE.Mesh(g, glassMaterial(tint.glass, c.tint === 'claro', THREE.FrontSide))
      back.renderOrder = 1
      front.renderOrder = 5
      this.jar.add(back, front)
      if (this.shape.ribbon) this.jar.add(ribbon(this.shape, this.shape.ribbon, c.label.color))
      return
    }
    const metal = this.shape.kind === 'lata'
    const mat = new THREE.MeshPhysicalMaterial({
      color: tint.solid, roughness: metal ? 0.34 : 0.3, metalness: metal ? 0.75 : 0, clearcoat: metal ? 0 : 0.8,
      clearcoatRoughness: 0.15, side: THREE.DoubleSide, envMapIntensity: metal ? 1.6 : 0.9,
    })
    const body = new THREE.Mesh(g, mat)
    body.castShadow = body.receiveShadow = true
    this.jar.add(body)
    if (this.shape.kind === 'taza') {
      const handle = new THREE.Mesh(tube([[-0.98, 1.2, 0], [-1.3, 1.27, 0], [-1.52, 1.02, 0], [-1.42, 0.66, 0], [-1.16, 0.46, 0], [-0.94, 0.42, 0]], 0.085, 40, 14), mat)
      handle.castShadow = true
      this.jar.add(handle)
    }
  }

  private buildLabel(c: Candle, done: boolean) {
    disposeChildren(this.papers)
    this.seal = null
    const { y, h, arc } = this.shape.label
    if (c.label.design !== 'ninguna') {
      const width = arc * this.shape.radius(y)
      this.papers.add(paper(patchGeometry(this.shape, { angle: 0, y }, arc, h), texture(drawLabel(c, width / h)), c.label.color))
    }
    if (done) {
      this.seal = new THREE.Mesh(sealGeometry(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.6 }))
      const a = arc * 0.47
      const sy = y - h * 0.4
      const r = this.shape.radius(sy) * this.shape.smoothSection(a) + 0.03
      this.seal.position.set(Math.sin(a) * r, sy, Math.cos(a) * r)
      this.seal.rotation.set(0, a, -0.16)
      this.papers.add(this.seal)
    }
  }

  private buildTop(c: Candle) {
    disposeChildren(this.extras)
    const r = innerRadius(this.shape, this.shape.fill)
    if (c.topText === 'banderin') {
      const g = new THREE.PlaneGeometry(1.05, 0.44, 24, 1)
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.5) * 4.4) * 0.035)
      g.computeVertexNormals()
      const flag = paper(g, texture(drawFlag(c)), c.label.color)
      flag.position.set(0.5, 0.98, 0)
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.3, 8), new THREE.MeshStandardMaterial({ color: '#b98a5c', roughness: 0.8 }))
      stick.position.set(-0.02, 0.58, 0)
      stick.castShadow = true
      const g2 = new THREE.Group()
      g2.add(flag, stick)
      g2.position.set(-r * 0.5, 0, -r * 0.45)
      this.extras.add(g2)
    }
    if (c.topText === 'grabado') {
      const m = new THREE.MeshStandardMaterial({ map: texture(drawEngraving(c)), transparent: true, roughness: 0.8, depthWrite: false })
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.94 * this.shape.spread, r * 1.94 * this.shape.spread).rotateX(-Math.PI / 2), m)
      disc.position.y = 0.006
      disc.receiveShadow = true
      disc.name = 'grabado'
      this.extras.add(disc)
    }
  }

  private buildStickers(c: Candle, selected: string | null) {
    disposeChildren(this.stickers, false)
    c.stickers.forEach((s, i) => {
      const y = this.clampStickerY(s.y)
      const size = 0.42 * s.size
      const g = patchGeometry(this.shape, { angle: s.angle, y }, size / this.shape.radius(y), size, s.rot, 0.018 + i * 0.0015)
      const mesh = paper(g, stickerTexture(s.kind, this.onChange), '#fffaf0')
      if (s.id === selected) (mesh.material as THREE.MeshStandardMaterial).emissive.set('#33200a')
      mesh.userData.sticker = s.id
      this.stickers.add(mesh)
    })
  }

  clampStickerY(y: number) {
    return THREE.MathUtils.clamp(y, Math.max(0.24, this.shape.base + 0.08), this.shape.height - 0.24)
  }

  private setLevel(p: number) {
    const { base, fill, section } = this.shape
    const level = base + 0.05 + (fill - base - 0.05) * (1 - p)
    this.level = level
    const inner = (y: number) => innerRadius(this.shape, Math.max(y, base + 0.001)) - 0.006
    const rings: [number, number][] = [[0.0001, base], [inner(base) * 0.97, base]]
    for (let i = 0; i <= 14; i++) {
      const y = base + 0.02 + ((level - 0.02 - base - 0.02) * i) / 14
      rings.push([inner(y), Math.max(y, base + 0.01)])
    }
    const r = inner(level)
    const dip = 0.035 * smooth(p, 0, 0.03)
    rings.push([r, level - 0.006], [r - 0.012, level])
    for (let i = 1; i <= 12; i++) {
      const k = 1 - i / 12
      rings.push([Math.max(0.0001, (r - 0.012) * k), level - dip * smooth(1 - k, 0.1, 0.55)])
    }
    this.wax.geometry.dispose()
    this.wax.geometry = sweep(rings, section, 96)
    this.surface.position.y = level - dip
    const u = this.uniforms
    u.uBase.value = base
    u.uFill.value = fill
    u.uLevel.value = level
    u.uFlame.value.set(0, level + 0.2, 0)

    this.film.geometry.dispose()
    const film: [number, number][] = []
    for (let i = 0; i <= 12; i++) {
      const y = level + ((fill - level) * i) / 12
      film.push([inner(y), y])
    }
    this.film.geometry = sweep(film, section, 96)
    this.film.visible = this.shape.kind === 'vidrio' && p > 0.01
    this.wick.visible = p < 1
    // Al final el banderín y el grabado se van con la cera.
    this.extras.visible = p < 0.97
  }

  private placeToppers(p: number) {
    const { toppers } = this.candle!
    const known = new Map(this.toppers.children.map((m) => [m.userData.topper as string, m as THREE.Mesh]))
    const r = this.surfaceRadius
    const shrink = innerRadius(this.shape, this.level) / innerRadius(this.shape, this.shape.fill)
    for (const t of toppers) {
      let mesh = known.get(t.id)
      if (!mesh) {
        mesh = new THREE.Mesh(topperGeometry(t.kind), isMold(t.kind) ? moldMaterial() : driedMaterial())
        mesh.castShadow = mesh.receiveShadow = true
        mesh.userData.topper = t.id
        this.toppers.add(mesh)
      }
      known.delete(t.id)
      const mat = mesh.material as THREE.MeshStandardMaterial
      if (t.color) mat.color.set(t.color)
      mat.emissive.set(t.id === this.selected ? '#4a2c0c' : '#000000')
      // La cera de los moldes se ablanda y se aplasta; las flores aguantan más y se hunden.
      const soft = isMold(t.kind) ? smooth(p, 0.12, 0.72) : 0
      const gone = isMold(t.kind) ? smooth(p, 0.7, 0.9) : smooth(p, 0.72, 0.96)
      const s = t.size * shrink
      mesh.visible = gone < 1
      mesh.scale.set(s * (1 + soft * 0.28) * (1 - gone * 0.5), Math.max(0.001, s * (1 - soft * 0.88) * (1 - gone)), s * (1 + soft * 0.28) * (1 - gone * 0.5))
      mesh.position.set(t.x * r, this.uniforms.uLevel.value - this.surface.position.y - gone * 0.1, t.z * r)
      mesh.rotation.y = t.rot
    }
    known.forEach((m) => {
      ;(m.material as THREE.Material).dispose()
      m.removeFromParent()
    })
  }

  /** Lleva un punto de la superficie (en radios) a un lugar permitido. */
  static clampTopper(x: number, z: number) {
    const d = Math.hypot(x, z) || 0.001
    const k = THREE.MathUtils.clamp(d, WICK_CLEARANCE, TOPPER_REACH) / d
    return { x: x * k, z: z * k }
  }

  get pickable() {
    return [...this.toppers.children.filter((m) => m.visible), ...this.stickers.children]
  }
  get jarMeshes() {
    return this.jar.children
  }
  get surfaceRadius() {
    return innerRadius(this.shape, this.level) * this.shape.spread
  }
  flamePosition(out: THREE.Vector3) {
    return this.flame.getWorldPosition(out).setY(this.surface.getWorldPosition(new THREE.Vector3()).y + 0.3 * this.group.scale.y)
  }

  /** Al cambiar de vela, la llama aparece ya prendida o apagada, sin transición. */
  snapFlame(lit: boolean) {
    this.life = lit ? 1 : 0
  }

  /** Devuelve cuánta llama hay, de 0 a 1. */
  animate(time: number, dt: number, lit: boolean, camera: THREE.Camera, calm: boolean, fadeSeconds = 0.8) {
    this.life = THREE.MathUtils.clamp(this.life + (lit ? dt / 0.9 : -dt / fadeSeconds), 0, 1)
    const life = smooth(this.life, 0, 1)
    this.flame.visible = life > 0.01
    // Al terminarse la cera, la mecha espera a que la llama se vaya.
    this.wick.visible = this.progress < 1500 || this.life > 0
    this.flameMat.uniforms.uTime.value = time
    this.flameMat.uniforms.uLife.value = life
    this.flameMat.uniforms.uCalm.value = calm ? 0.15 : 1
    const local = this.group.worldToLocal(camera.position.clone())
    this.flame.rotation.y = Math.atan2(local.x, local.z)
    const flicker = calm ? 1 : 0.93 + 0.07 * Math.sin(time * 9.1) * Math.sin(time * 4.3 + 1) + 0.045 * Math.sin(time * 17.7)
    this.light.intensity = 5.2 * life * flicker
    this.flamePosition(this.light.position)
    this.light.position.y += 0.16
    this.uniforms.uGlow.value = moldGlow.value = life * flicker
    this.uniforms.uPool.value = this.surfaceRadius * (0.3 + 0.42 * smooth(this.progress / 1500, 0, 0.12)) * life
    const engraving = this.extras.getObjectByName('grabado') as THREE.Mesh | undefined
    if (engraving) (engraving.material as THREE.MeshStandardMaterial).opacity = 1 - 0.35 * life
    return life
  }

  /** Para la foto del catálogo de frascos: sin cera, papeles ni sello. */
  showOnlyJar() {
    this.group.children.forEach((c) => (c.visible = c === this.jar))
  }

  /** Todavía hay llama, aunque se esté apagando. */
  get burning() {
    return this.life > 0
  }

  scentColors() {
    return (this.candle?.scents ?? []).map((s) => SCENTS[s].color)
  }

  dispose() {
    for (const g of [this.jar, this.papers, this.extras]) disposeChildren(g)
    disposeChildren(this.stickers, false)
    this.toppers.children.forEach((m) => ((m as THREE.Mesh).material as THREE.Material).dispose())
    this.wax.geometry.dispose()
    this.film.geometry.dispose()
    this.waxMat.dispose()
    this.flameMat.dispose()
  }
}

/** Papel opaco con el contorno recortado por la transparencia del dibujo; de atrás se ve liso. */
const paper = (g: THREE.BufferGeometry, map: THREE.Texture, back: string) => {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.86, alphaTest: 0.5, side: THREE.DoubleSide, alphaToCoverage: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.uBack = { value: new THREE.Color(back) }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBack;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = uBack * .62;')
  }
  const mesh = new THREE.Mesh(g, m)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/** Cinta atada al cuello del frasco, con su moño adelante. */
const ribbon = (j: JarShape, y: number, color: string) => {
  const b = new Builder()
  const r = j.radius(y) + 0.02
  const z = r + 0.05
  for (const dy of [-0.03, 0.03]) b.add(new THREE.TorusGeometry(r, 0.032, 10, 80).rotateX(Math.PI / 2), color, { at: [0, y + dy, 0] })
  for (const s of [-1, 1]) {
    b.add(new THREE.TorusGeometry(0.13, 0.034, 10, 30), color, { at: [s * 0.17, y + 0.03, z], rot: [0, 0, s * 0.3], scale: [1.25, 0.8, 1.3] })
    b.add(tube([[0, y, z], [s * 0.1, y - 0.16, z + 0.09], [s * 0.2, y - 0.38, z + 0.2]], 0.03, 16, 8), color, { scale: [1, 1, 1] })
  }
  b.add(ball(), color, { at: [0, y, z + 0.01], scale: [0.062, 0.058, 0.05] })
  const mesh = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))
  mesh.castShadow = true
  return mesh
}

/** Sello de lacre con una tilde: el logro de la vela terminada. */
const sealGeometry = () => {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2
    const r = 0.2 + 0.014 * Math.sin(a * 5 + 1) + 0.01 * Math.sin(a * 8)
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r))
  }
  const blob = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.008, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 5 })
  const b = new Builder()
  b.add(blob, '#8e1f2b')
  b.add(new THREE.TorusGeometry(0.15, 0.011, 8, 40), '#b53a42', { at: [0, 0, 0.03] })
  b.add(tube([[-0.075, 0.005, 0.03], [-0.045, -0.025, 0.036], [-0.02, -0.06, 0.03]], 0.017, 12, 8), '#e9b04a')
  b.add(tube([[-0.02, -0.06, 0.03], [0.03, 0.01, 0.036], [0.09, 0.075, 0.03]], 0.017, 12, 8), '#e9b04a')
  return b.build()
}

const disposeChildren = (g: THREE.Object3D, maps = true) => {
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.geometry.dispose()
    for (const m of [o.material].flat()) {
      if (maps) (m as THREE.MeshStandardMaterial).map?.dispose()
      m.dispose()
    }
  })
  g.clear()
}
