/**
 * Todos los sonidos se fabrican acá con matemática: no hay grabaciones ni canciones de nadie,
 * así que no hay derechos de autor de terceros. Cada pista se calcula una vez y se repite sin corte.
 */
import type { TrackId } from '../data/store'

export const RATE = 32_000
type Stereo = [Float32Array, Float32Array]

const seeded = (seed: number) => () => {
  seed = (seed * 48271) % 2147483647
  return seed / 2147483647
}

const stereo = (seconds: number): Stereo => [new Float32Array(Math.round(seconds * RATE)), new Float32Array(Math.round(seconds * RATE))]

/** Filtro pasabajos simple, de un polo. */
const lowpass = (hz: number) => {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / RATE)
  let y = 0
  return (x: number) => (y += k * (x - y))
}

/** Funde el final con el principio, para que la vuelta no se note. */
const loopable = (src: Stereo, seconds: number, fade: number): Stereo => {
  const n = seconds * RATE
  const f = fade * RATE
  return src.map((ch) => {
    const out = ch.slice(0, n)
    for (let i = 0; i < f; i++) {
      const t = i / f
      out[i] = ch[i] * Math.sin((t * Math.PI) / 2) + ch[n + i] * Math.cos((t * Math.PI) / 2)
    }
    return out
  }) as Stereo
}

const normalize = (s: Stereo, rms: number): Stereo => {
  let sum = 0
  let peak = 0
  for (const ch of s) for (const v of ch) {
    sum += v * v
    peak = Math.max(peak, Math.abs(v))
  }
  const now = Math.sqrt(sum / (s[0].length * 2)) || 1
  const gain = Math.min(rms / now, 0.85 / (peak || 1))
  for (const ch of s) for (let i = 0; i < ch.length; i++) ch[i] *= gain
  return s
}

const noiseTrack = (seconds: number, fade: number, rms: number, make: (rnd: () => number, side: number) => (t: number) => number) => {
  const s = stereo(seconds + fade)
  s.forEach((ch, side) => {
    const f = make(seeded(911 + side * 77), side)
    for (let i = 0; i < ch.length; i++) ch[i] = f(i / RATE)
  })
  return normalize(loopable(s, seconds, fade), rms)
}

/** Golpecitos cortos repartidos al azar: chispas, gotas. */
const sprinkle = (s: Stereo, seed: number, perSecond: number, grain: (rnd: () => number) => { length: number; f: (t: number) => number; gain: number }) => {
  const rnd = seeded(seed)
  const total = s[0].length / RATE
  for (let t = 0; t < total; t += -Math.log(rnd() + 1e-9) / perSecond) {
    const g = grain(rnd)
    const pan = 0.25 + rnd() * 0.5
    const at = Math.floor(t * RATE)
    const n = Math.floor(g.length * RATE)
    for (let i = 0; i < n; i++) {
      const v = g.f(i / RATE) * g.gain
      const k = (at + i) % s[0].length
      s[0][k] += v * (1 - pan)
      s[1][k] += v * pan
    }
  }
}

const TAU = Math.PI * 2

const AMBIENT: Partial<Record<TrackId, () => Stereo>> = {
  mecha: () => {
    const s = noiseTrack(20, 2, 0.012, (rnd) => {
      const lp = lowpass(320)
      return (t) => lp(rnd() * 2 - 1) * (0.8 + 0.2 * Math.sin(t * 0.9))
    })
    sprinkle(s, 5, 5, (rnd) => {
      const hz = 900 + rnd() * 3800
      const decay = 260 + rnd() * 900
      return { length: 0.03, gain: 0.05 + rnd() ** 5 * 0.5, f: (t) => (Math.sin(TAU * hz * t) * 0.5 + (rnd() * 2 - 1) * 0.6) * Math.exp(-t * decay) }
    })
    return s
  },
  lluvia: () => {
    const s = noiseTrack(24, 2, 0.05, (rnd) => {
      const a = lowpass(5200)
      const b = lowpass(620)
      const slow = lowpass(160)
      return (t) => {
        const x = rnd() * 2 - 1
        return (a(x) - b(x) * 0.8) * (0.88 + 0.12 * Math.sin(t * 0.52)) + slow(x) * 0.9
      }
    })
    sprinkle(s, 31, 26, (rnd) => {
      const hz = 1400 + rnd() * 2600
      return { length: 0.05, gain: 0.012 + rnd() ** 3 * 0.05, f: (t) => Math.sin(TAU * hz * t * (1 + t * 5)) * Math.exp(-t * 110) }
    })
    return s
  },
  mar: () => noiseTrack(36, 3, 0.07, (rnd, side) => {
    const low = lowpass(420)
    const high = lowpass(3600)
    const cut = lowpass(900)
    return (t) => {
      const x = rnd() * 2 - 1
      const phase = ((t + side * 0.5) / 12) % 1
      const wave = phase < 0.38 ? Math.sin((phase / 0.38) * (Math.PI / 2)) ** 2 : Math.cos(((phase - 0.38) / 0.62) * (Math.PI / 2)) ** 1.7
      return low(x) * (0.55 + wave * 1.1) + (high(x) - cut(x)) * wave ** 2.4 * 0.42
    }
  }),
  viento: () => noiseTrack(40, 3, 0.05, (rnd, side) => {
    let a = 0
    let b = 0
    return (t) => {
      // Filtro resonante cuya altura sube y baja despacio: eso es el silbido del viento.
      const gust = 0.5 + 0.5 * Math.sin((t * TAU) / 20 + side * 0.4) * Math.sin((t * TAU) / 8 + 1)
      const f = 2 * Math.sin((Math.PI * (240 + gust * 420)) / RATE)
      a += f * b
      b += f * (rnd() * 2 - 1 - a - b * 0.34)
      return a * (0.35 + gust * 0.8)
    }
  }),
  grillos: () => {
    const s = noiseTrack(24, 2, 0.006, (rnd) => {
      const lp = lowpass(700)
      return () => lp(rnd() * 2 - 1)
    })
    for (const [hz, every, offset, gain, pan] of [[4150, 1.2, 0, 0.03, 0.25], [4480, 1.5, 0.55, 0.022, 0.75], [3870, 2, 1.1, 0.016, 0.5]]) {
      for (let t = offset; t < 24; t += every) {
        for (let c = 0; c < 4; c++) {
          const at = Math.floor((t + c * 0.055) * RATE)
          for (let i = 0; i < 0.04 * RATE; i++) {
            const e = Math.sin((Math.PI * i) / (0.04 * RATE)) ** 2
            const v = Math.sin((TAU * hz * i) / RATE) * e * gain
            const k = (at + i) % s[0].length
            s[0][k] += v * (1 - pan) * 2
            s[1][k] += v * pan * 2
          }
        }
      }
    }
    return s
  },
  marron: () => noiseTrack(20, 2, 0.11, (rnd) => {
    let y = 0
    const lp = lowpass(900)
    return () => {
      y = (y + (rnd() * 2 - 1) * 0.02) / 1.02
      return lp(y * 3.5)
    }
  }),
}

// ---------- Música ----------
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
type Note = { at: number; midi: number; length: number; gain: number; pan?: number }

type Voice = { kind: 'pad' } | { kind: 'golpe'; attack: number; partials: [ratio: number, gain: number, decay: number][] }

const partials = (list: [number, number, number][], attack: number): Voice => ({ kind: 'golpe', attack, partials: list })

/**
 * Suma una nota percutida directo en la memoria. Es mucho más rápido que crear un oscilador por nota:
 * la onda sale de una recurrencia (sen siguiente = 2·cos(w)·actual − anterior) y solo multiplica y suma.
 */
const strike = (out: Stereo, voice: Extract<Voice, { kind: 'golpe' }>, n: Note) => {
  const angle = (((n.pan ?? 0) + 1) * Math.PI) / 4
  const left = Math.cos(angle)
  const right = Math.sin(angle)
  const rise = Math.max(1, Math.floor(voice.attack * RATE))
  const start = Math.floor(n.at * RATE)
  for (const [ratio, gain, decay] of voice.partials) {
    const w = (2 * Math.PI * hz(n.midi) * ratio) / RATE
    const turn = 2 * Math.cos(w)
    const peak = n.gain * gain
    const fall = Math.floor(n.length * decay * RATE)
    const fade = (0.00005 / peak) ** (1 / fall)
    let now = 0
    let before = -Math.sin(w)
    let env = peak
    const end = Math.min(rise + fall, out[0].length - start)
    for (let i = 0; i < end; i++) {
      const v = now * (i < rise ? (peak * i) / rise : (env *= fade))
      out[0][start + i] += v * left
      out[1][start + i] += v * right
      const next = turn * now - before
      before = now
      now = next
    }
  }
}

const softPiano = partials([[1, 1, 1], [2, 0.34, 0.7], [3, 0.1, 0.45], [4.01, 0.05, 0.3]], 0.012)
const bowl = partials([[1, 1, 1], [1.004, 0.7, 1], [2.71, 0.32, 0.6], [5.18, 0.1, 0.32]], 0.05)
const keys = partials([[1, 1, 1], [1.003, 0.5, 1], [2, 0.16, 0.5], [7, 0.025, 0.08]], 0.02)

const pad: Voice = { kind: 'pad' }

/** Acorde sostenido: tres ondas de sierra apenas desafinadas, con un filtro que se abre y se cierra. */
const sustain = (out: Stereo, n: Note) => {
  const start = Math.floor(n.at * RATE)
  const len = Math.min(Math.floor(n.length * RATE), out[0].length - start)
  const steps = [-7, 0, 6].map((cents) => (hz(n.midi) * 2 ** (cents / 1200)) / RATE)
  const phase = [0.1, 0.45, 0.8]
  let a = 0
  let b = 0
  let k = 0
  for (let i = 0; i < len; i++) {
    const t = i / len
    if (i % 64 === 0) k = 1 - Math.exp((-2 * Math.PI * (380 + 520 * Math.sin(Math.PI * t))) / RATE)
    let x = 0
    for (let o = 0; o < 3; o++) {
      phase[o] += steps[o]
      if (phase[o] >= 1) phase[o] -= 1
      x += phase[o] * 2 - 1
    }
    a += k * (x - a)
    b += k * (a - b)
    const env = t < 0.36 ? t / 0.36 : t > 0.6 ? (1 - t) / 0.4 : 1
    const v = b * env * n.gain
    out[0][start + i] += v
    out[1][start + i] += v
  }
}

/** Sala: ocho ecos cruzados que se van apagando y perdiendo brillo. */
const reverb = (dry: Stereo, wet: number): Stereo => {
  const sizes = [1201, 1433, 1607, 1867, 2053, 2251, 2399, 2647]
  const lines = sizes.map((n) => new Float32Array(n))
  const at = sizes.map(() => 0)
  const dull = sizes.map(() => 0)
  const keep = sizes.map((n) => 0.001 ** (n / RATE / 3.2)) // se apaga en unos 3 segundos
  const out = dry.map((d) => d.slice()) as Stereo
  const v = new Float64Array(8)
  for (let i = 0; i < dry[0].length; i++) {
    let sum = 0
    for (let k = 0; k < 8; k++) {
      dull[k] += 0.42 * (lines[k][at[k]] - dull[k])
      v[k] = dull[k] * keep[k]
      sum += v[k]
    }
    sum *= 0.25
    for (let k = 0; k < 8; k++) {
      lines[k][at[k]] = v[k] - sum + dry[k & 1][i] * 0.35
      if (++at[k] === sizes[k]) at[k] = 0
    }
    out[0][i] += wet * (v[0] + v[2] + v[4] + v[6])
    out[1][i] += wet * (v[1] + v[3] + v[5] + v[7])
  }
  return out
}

type Song = { seconds: number; rms: number; wet: number; notes: () => [Voice, Note[]][]; extra?: (out: Stereo) => void }

const SONGS: Partial<Record<TrackId, Song>> = {
  nubes: {
    seconds: 80, rms: 0.07, wet: 0.5,
    notes: () => {
      const chords = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 69], [45, 57, 61, 64, 71]]
      const long = Array.from({ length: 8 }, (_, i) =>
        chords[i % 4].map((midi, k): Note => ({ at: i * 10, midi, length: 14, gain: k === 0 ? 0.075 : 0.034 }))).flat()
      const rnd = seeded(88)
      const scale = [74, 76, 78, 81, 83, 86]
      const bells = Array.from({ length: 18 }, (_, i): Note => ({
        at: i * 4.4 + rnd() * 2, midi: scale[Math.floor(rnd() * 6)], length: 5, gain: 0.018 + rnd() * 0.02, pan: rnd() * 1.2 - 0.6,
      }))
      return [[pad, long], [softPiano, bells]]
    },
  },
  piano: {
    seconds: 96, rms: 0.065, wet: 0.34,
    notes: () => {
      // Acordes abiertos en la menor, con una melodía pentatónica que deja mucho silencio.
      const roots = [[45, 52, 60], [41, 48, 57], [48, 55, 64], [43, 50, 59], [45, 52, 60], [38, 50, 57], [41, 48, 60], [43, 52, 59]]
      const rnd = seeded(23)
      const left: Note[] = []
      const right: Note[] = []
      const scale = [69, 72, 74, 76, 79, 81, 84]
      let step = 3
      for (let bar = 0; bar < 16; bar++) {
        const at = bar * 6
        roots[bar % 8].forEach((midi, k) => left.push({ at: at + k * 0.75, midi, length: 6.5, gain: k ? 0.1 : 0.15, pan: -0.25 }))
        left.push({ at: at + 3.0, midi: roots[bar % 8][1], length: 4, gain: 0.06, pan: -0.25 })
        for (const beat of [0.75, 2.25, 3, 3.75, 4.5, 5.25]) {
          if (rnd() > 0.44) continue
          step = Math.max(0, Math.min(6, step + Math.round((rnd() - 0.5) * 3.6)))
          right.push({ at: at + beat + rnd() * 0.03, midi: scale[step], length: 4.2, gain: 0.07 + rnd() * 0.06, pan: 0.25 })
        }
      }
      return [[softPiano, left], [softPiano, right]]
    },
  },
  cuencos: {
    seconds: 90, rms: 0.06, wet: 0.42,
    notes: () => {
      const order = [48, 55, 60, 50, 57, 48, 62, 55, 52, 60]
      return [[bowl, order.map((midi, i): Note => ({ at: i * 9 + (i % 3) * 0.7, midi, length: 15, gain: 0.2, pan: ((i % 3) - 1) * 0.4 }))]]
    },
  },
  lofi: {
    seconds: (60 / 72) * 4 * 24, rms: 0.085, wet: 0.16,
    notes: () => {
      const beat = 60 / 72
      const chords = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [50, 53, 57, 60, 64], [48, 52, 55, 59, 62]]
      const bass = [41, 40, 38, 36]
      const rnd = seeded(61)
      const comp: Note[] = []
      const low: Note[] = []
      const lead: Note[] = []
      const scale = [72, 74, 76, 79, 81, 84]
      for (let bar = 0; bar < 24; bar++) {
        const t = bar * 4 * beat
        const c = chords[bar % 4]
        for (const [b, g] of [[0, 0.085], [2.58, 0.055]]) c.forEach((midi, k) => comp.push({ at: t + b * beat + k * 0.018, midi, length: b ? 1.7 : 2.8, gain: g }))
        low.push({ at: t, midi: bass[bar % 4], length: 2, gain: 0.26 }, { at: t + 2.58 * beat, midi: bass[bar % 4] + (bar % 2 ? 7 : 0), length: 1.2, gain: 0.17 })
        if (bar % 8 < 2) continue
        for (const b of [0.5, 1, 1.58, 2, 3, 3.58]) {
          if (rnd() < 0.3) lead.push({ at: t + b * beat, midi: scale[Math.floor(rnd() * 6)], length: 1.9, gain: 0.05 + rnd() * 0.03, pan: 0.3 })
        }
      }
      return [[keys, comp], [keys, low], [softPiano, lead]]
    },
    extra: (out) => {
      const beat = 60 / 72
      const rnd = seeded(7)
      const add = (at: number, length: number, f: (t: number) => number) => {
        const k = Math.floor(at * RATE)
        for (let i = 0; i < length * RATE; i++) {
          const v = f(i / RATE)
          out[0][k + i] += v
          out[1][k + i] += v
        }
      }
      /** Ruido entre dos frecuencias, que se apaga rápido: caja y platillo. */
      const hit = (at: number, low: number, high: number, length: number, gain: number) => {
        const a = lowpass(high)
        const b = lowpass(low)
        add(at, length, (t) => {
          const x = a(rnd() * 2 - 1)
          return (x - b(x)) * gain * 0.0003 ** (t / length)
        })
      }
      const kick = (at: number) => {
        let phase = 0
        add(at, 0.3, (t) => {
          phase += (TAU * (44 + 61 * Math.exp(-t * 26))) / RATE
          return Math.sin(phase) * 0.34 * 0.0003 ** (t / 0.3)
        })
      }
      for (let bar = 0; bar < 24; bar++) {
        const t = bar * 4 * beat
        for (const b of [0, 2.58]) kick(t + b * beat)
        for (const b of [1, 3]) hit(t + b * beat, 700, 2600, 0.16, 0.3)
        for (let e = 0; e < 8; e++) hit(t + (Math.floor(e / 2) + (e % 2 ? 0.58 : 0)) * beat, 6500, 12000, 0.05, e % 2 ? 0.03 : 0.05)
      }
    },
  },
}

const TAIL = 9 // segundos de cola que se suman al principio, para que la vuelta sea continua

const renderSong = (song: Song): Stereo => {
  const n = Math.round(song.seconds * RATE)
  const dry = stereo(song.seconds + TAIL)
  for (const [voice, notes] of song.notes()) {
    for (const note of notes) {
      if (voice.kind === 'pad') sustain(dry, note)
      else strike(dry, voice, note)
    }
  }
  song.extra?.(dry)
  const full = reverb(dry, song.wet)
  const out = full.map((d) => {
    const soft = lowpass(5200)
    for (let i = 0; i < d.length; i++) d[i] = soft(d[i])
    const o = d.slice(0, n)
    for (let i = 0; i < d.length - n; i++) o[i] += d[n + i]
    return o
  }) as Stereo
  return normalize(out, song.rms)
}

export const renderTrack = (id: TrackId): Stereo => {
  const song = SONGS[id]
  return song ? renderSong(song) : AMBIENT[id]!()
}
