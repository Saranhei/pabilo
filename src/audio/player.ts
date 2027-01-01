/** Mezcla las pistas y toca las campanitas. El audio arranca recién cuando la persona toca algo. */
import { TRACKS, type TrackId } from '../data/store'
import { RATE } from './synth'

export const TRACK_NAMES: Record<TrackId, string> = {
  mecha: 'Mecha crepitando', lluvia: 'Lluvia', mar: 'Mar', viento: 'Viento', grillos: 'Grillos', marron: 'Ruido marrón',
  piano: 'Piano', campanitas: 'Campanitas', nubes: 'Nubes', cuencos: 'Cuencos', teclas: 'Teclado suave', bajo: 'Bajo', ritmo: 'Ritmo lo-fi',
}
export const AMBIENCE: TrackId[] = ['mecha', 'lluvia', 'mar', 'viento', 'grillos', 'marron']
export const MUSIC: TrackId[] = ['piano', 'campanitas', 'nubes', 'cuencos', 'teclas', 'bajo', 'ritmo']

type Channel = { gain: GainNode; source: AudioBufferSourceNode | null; loading: boolean }

let ctx: AudioContext | null = null
let master: GainNode
const channels = new Map<TrackId, Channel>()
let wanted: Record<TrackId, number> | null = null
let audible = false
/** Momento en que arrancó el tema. Una capa que se suma después entra por donde va la canción, no desde cero. */
let songStart: number | null = null

/** Hay que llamarla desde un toque: los navegadores no dejan sonar nada antes. */
export const unlockAudio = () => {
  if (!ctx) {
    // En iPhone, esto hace que suene aunque el teléfono esté en silencio, como un reproductor de música.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback'
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    // Si se suman muchas pistas fuertes, esto baja los picos para que no distorsione.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 12
    master.connect(limiter).connect(ctx.destination)
  }
  if (ctx.state !== 'running') void ctx.resume()
  apply()
}

const ramp = (p: AudioParam, to: number, seconds: number) => {
  const t = ctx!.currentTime
  p.cancelScheduledValues(t)
  p.setTargetAtTime(to, t, seconds / 3)
}

let worker: Worker | null = null
const render = (id: TrackId) =>
  new Promise<Float32Array<ArrayBuffer>[]>((resolve) => {
    worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const w = worker
    const done = (e: MessageEvent<{ id: TrackId; sound: Float32Array<ArrayBuffer>[] }>) => {
      if (e.data.id !== id) return
      w.removeEventListener('message', done)
      resolve(e.data.sound)
    }
    w.addEventListener('message', done)
    w.postMessage(id)
  })

const start = async (id: TrackId, ch: Channel) => {
  ch.loading = true
  const data = await render(id)
  ch.loading = false
  if (!ctx || !wanted || wanted[id] <= 0) return
  const b = ctx.createBuffer(2, data[0].length, RATE)
  data.forEach((d, c) => b.copyToChannel(d, c))
  const s = ctx.createBufferSource()
  s.buffer = b
  s.loop = true
  s.connect(ch.gain)
  if (MUSIC.includes(id)) {
    const at = ctx.currentTime + 0.05
    songStart ??= at
    s.start(at, (at - songStart) % b.duration)
  } else s.start()
  ch.source = s
}

const apply = () => {
  if (!ctx || !wanted) return
  ramp(master.gain, audible ? 1 : 0, audible ? 1.2 : 1.8)
  for (const id of TRACKS) {
    const volume = wanted[id]
    let ch = channels.get(id)
    if (!ch) {
      if (volume <= 0 || !audible) continue
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(master)
      ch = { gain, source: null, loading: false }
      channels.set(id, ch)
    }
    ramp(ch.gain.gain, volume ** 1.6 * 1.7, 0.5)
    if (volume > 0 && audible && !ch.source && !ch.loading) void start(id, ch)
    if (volume <= 0 && ch.source) {
      // Se libera la memoria de las pistas apagadas.
      const s = ch.source
      ch.source = null
      s.stop(ctx.currentTime + 1.5)
    }
  }
}

export const setMix = (volumes: Record<TrackId, number>, on: boolean) => {
  const changed = wanted !== volumes || audible !== on
  wanted = volumes
  audible = on
  if (!changed) return
  apply()
}

/** `fin`: se apagó la mecha. `listo`: terminó el descanso. `logro`: la vela se terminó. */
export const chime = (kind: 'fin' | 'listo' | 'logro') => {
  if (!ctx) return
  // «Pim, pim, pum» al apagarse. Están en la tonalidad del tema, así no chocan con la música.
  const notes = { fin: [79, 79, 67], listo: [67, 72, 76], logro: [67, 72, 76, 79, 84] }[kind]
  const t0 = ctx.currentTime + 0.25
  if (audible) {
    // La música baja un momento para dejar oír la campanita, y vuelve sola.
    const g = master.gain
    g.cancelScheduledValues(ctx.currentTime)
    g.setTargetAtTime(0.35, ctx.currentTime, 0.12)
    g.setTargetAtTime(1, t0 + notes.length * 0.34 + 1.1, 0.8)
  }
  notes.forEach((m, i) => {
    for (const [ratio, gain, decay] of [[1, 0.28, 2.6], [2.76, 0.09, 1.3], [5.4, 0.03, 0.6]]) {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      const at = t0 + i * 0.34
      o.frequency.value = 440 * 2 ** ((m - 69) / 12) * ratio
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(gain, at + 0.008)
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
      o.connect(g).connect(ctx!.destination)
      o.start(at)
      o.stop(at + decay)
    }
  })
}
