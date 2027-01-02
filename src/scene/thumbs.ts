/** Fotos chiquitas de cada pieza, sacadas con la misma escena 3D. Se hacen de a una para no trabar la pantalla. */
import * as THREE from 'three'
import { SCENTS, type BotanicalId, type JarId, type MoldId, type ScentId, type TintId } from '../domain/catalog'
import { newCandle, type Candle } from '../domain/candle'
import { progress } from '../domain/session'
import { Builder } from './builder'
import { CandleModel } from './candleModel'
import { roomReflections } from './environment'
import { driedMaterial, moldMaterial } from './materials'
import { topperGeometry } from './toppers'

type Shot = { object: THREE.Object3D; height: number; center: number; pitch: number; w: number; h: number; done?: () => void }

class Studio {
  private renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50)
  constructor() {
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.2
    this.scene.environment = roomReflections(this.renderer)
    this.scene.environmentIntensity = 0.8
    const key = new THREE.DirectionalLight('#ffe2bc', 2.2)
    key.position.set(-3, 5, 4)
    this.scene.add(key, new THREE.HemisphereLight('#d8dccb', '#5a3424', 0.9))
  }
  shoot({ object, height, center, pitch, w, h, done }: Shot) {
    this.renderer.setSize(w, h, false)
    this.scene.add(object)
    const d = height / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    this.camera.aspect = w / h
    this.camera.position.set(0, center + Math.sin(pitch) * d, Math.cos(pitch) * d)
    this.camera.lookAt(0, center, 0)
    this.camera.updateProjectionMatrix()
    this.renderer.render(this.scene, this.camera)
    const url = this.renderer.domElement.toDataURL('image/webp', 0.9)
    this.scene.remove(object)
    done?.()
    return url
  }
}

let studio: Studio | null = null
const cache = new Map<string, Promise<string>>()
/** Las piezas sueltas salen enseguida y pasan antes que las velas enteras, que tardan más. */
const pieces: (() => void)[] = []
const candles: (() => void)[] = []
let working = false
const work = () => {
  const job = pieces.shift() ?? candles.shift()
  if (!job) return void (working = false)
  working = true
  job()
  setTimeout(work, 12)
}

const photo = (key: string, make: () => Shot) => {
  let p = cache.get(key)
  if (!p) {
    p = new Promise((resolve) => {
      ;(key.startsWith('vela:') ? candles : pieces).push(() => resolve((studio ??= new Studio()).shoot(make())))
      if (!working) {
        working = true
        setTimeout(work, 60)
      }
    })
    cache.set(key, p)
  }
  return p
}

export const jarThumb = (jar: JarId, tint: TintId) =>
  photo(`frasco:${jar}:${tint}`, () => {
    const base = newCandle(0)
    const m = new CandleModel()
    m.update({ ...base, jar, tint, label: { ...base.label, design: 'ninguna' } }, 1)
    m.showOnlyJar()
    return { object: m.group, height: m.shape.kind === 'taza' ? 3.5 : m.shape.spread < 0.8 ? 3.3 : 3.05, center: m.shape.height / 2, pitch: 0.3, w: 200, h: 200, done: () => m.dispose() }
  })

export const topperThumb = (kind: MoldId | BotanicalId, color: string | null) =>
  photo(`adorno:${kind}:${color}`, () => {
    const mat = color ? moldMaterial(color) : driedMaterial()
    const mesh = new THREE.Mesh(topperGeometry(kind), mat)
    mesh.rotation.y = 0.35
    return { object: mesh, height: 0.84, center: 0.07, pitch: 0.95, w: 200, h: 200, done: () => mat.dispose() }
  })

export const scentThumb = (id: ScentId) =>
  photo(`esencia:${id}`, () => {
    const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32)
    const b = new Builder()
    b.add(lathe([[0.001, 0], [0.27, 0], [0.3, 0.04], [0.3, 0.5], [0.26, 0.6], [0.13, 0.68], [0.12, 0.76]]), SCENTS[id].color)
    b.add(lathe([[0.15, 0.74], [0.16, 0.76], [0.16, 0.92], [0.14, 0.94], [0.001, 0.94]]), '#2b1a18')
    b.add(lathe([[0.1, 0.94], [0.11, 1.05], [0.09, 1.2], [0.05, 1.25], [0.001, 1.26]]), '#4a2c2a')
    b.add(lathe([[0.305, 0.13], [0.305, 0.43]]), '#f0dfba')
    const g = b.build()
    const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide })
    return { object: new THREE.Mesh(g, mat), height: 1.6, center: 0.62, pitch: 0.18, w: 160, h: 200, done: () => { g.dispose(); mat.dispose() } }
  })

/** Foto de una vela para el estante: en curso, con la cera que le queda; terminada, vacía y con su sello. */
export const candleThumb = async (c: Candle) => {
  const p = progress(c.session, c.plan, Date.now())
  const { session: _, createdAt: __, ...look } = c
  const key = `vela:${Math.round(p * 40)}:${JSON.stringify(look)}`
  const pending = c.stickers.length > 0
  if (pending) await warmStickers(c)
  return photo(key, () => {
    const m = new CandleModel()
    m.update(c, p)
    m.group.rotation.y = -0.1
    return { object: m.group, height: 3.5, center: 1.42, pitch: 0.16, w: 384, h: 420, done: () => m.dispose() }
  })
}

/** Los stickers cargan como imagen: hay que esperarlos antes de sacar la foto. */
const warmStickers = (c: Candle) => {
  const m = new CandleModel()
  m.update(c, 1)
  m.dispose()
  return new Promise((r) => setTimeout(r, 250))
}
