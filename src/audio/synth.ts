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
  // Solo chasquidos, con silencio entre medio: cualquier ruido continuo de fondo se escucha como viento.
  mecha: () => {
    const seconds = 30
    const s = stereo(seconds)
    const rnd = seeded(5)
    const snap = (at: number, gain: number, woody: boolean) => {
      const pan = 0.35 + rnd() * 0.3
      const tone = woody ? 420 + rnd() * 500 : 1500 + rnd() * 3200
      const decay = woody ? 150 + rnd() * 120 : 420 + rnd() * 900
      const start = Math.floor(at * RATE)
      const soften = lowpass(woody ? 2400 : 7500)
      for (let i = 0; i < 0.05 * RATE; i++) {
        const t = i / RATE
        const v = soften((rnd() * 2 - 1) * 0.75 + Math.sin(TAU * tone * t) * 0.45) * Math.exp(-t * decay) * gain
        const k = (start + i) % s[0].length
        s[0][k] += v * (1 - pan)
        s[1][k] += v * pan
      }
    }
    // Chispitas sueltas.
    for (let t = 0; t < seconds; t += -Math.log(rnd() + 1e-9) / 4) snap(t, 0.04 + rnd() ** 3 * 0.16, false)
    // Crujidos de madera: uno más fuerte y algunos que lo siguen, como cuando la mecha se abre.
    for (let t = 0.6; t < seconds; t += 0.5 - Math.log(rnd() + 1e-9) * 1.1) {
      snap(t, 0.45 + rnd() * 0.45, true)
      let after = t
      for (let n = Math.floor(rnd() * 5); n > 0; n--) {
        after += 0.018 + rnd() * 0.08
        snap(after, 0.12 + rnd() * 0.35, rnd() < 0.3)
      }
    }
    return normalize(s, 0.03)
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

const bass = partials([[1, 1, 1], [2, 0.5, 0.75], [3, 0.2, 0.5], [4, 0.06, 0.3]], 0.015)
const celesta = partials([[1, 1, 1], [4, 0.22, 0.28], [10.1, 0.04, 0.08]], 0.004)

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

type Song = { rms: number; wet: number; notes: () => [Voice, Note[]][]; extra?: (out: Stereo) => void }

/**
 * La música es UN tema repartido en capas. Todas comparten tempo, acordes y largo, así que cualquier
 * combinación suena junta: cada una ocupa otro registro o llena los huecos de las demás.
 */
const BEAT = 60 / 72
const BARS = 24
const SONG_SECONDS = BEAT * 4 * BARS
/** El contratiempo cae apenas tarde: le da el vaivén de lo-fi. Todas las capas usan el mismo. */
const SWING = 0.58
const when = (bar: number, beat: number) => (bar * 4 + beat) * BEAT

// Ocho compases que se repiten: La m7, Fa maj7, Do, Sol 6, La m7, Fa maj7, Re m9, Sol sus4.
const ROOTS = [45, 41, 36, 43, 45, 41, 38, 43]
const CHORDS = [
  [57, 60, 64, 67], [57, 60, 64, 65], [55, 60, 62, 64], [55, 59, 62, 64],
  [57, 60, 64, 67], [57, 60, 64, 65], [57, 60, 64, 65], [55, 60, 62, 67],
]
const bars = Array.from({ length: BARS }, (_, i) => i)

/** Melodía: [compás, pulso, nota, pulsos que dura]. Usa solo la pentatónica de Do, que va bien sobre los ocho acordes. */
type Phrase = [bar: number, beat: number, midi: number, beats: number][]
const THEME: Phrase = [
  [0, 0, 76, 2], [0, 2, 79, 1], [0, 3, 76, 1], [1, 0, 72, 3], [1, 3, 74, 1],
  [2, 0, 76, 2], [2, 2, 74, 1], [2, 3, 72, 1], [3, 0, 74, 4],
  [4, 0, 76, 2], [4, 2, 79, 1], [4, 3, 81, 1], [5, 0, 79, 2], [5, 2, 76, 2],
  [6, 0, 74, 2], [6, 2, 76, 1], [6, 3, 74, 1], [7, 0, 72, 2], [7, 2, 74, 2],
]
const ANSWER: Phrase = [
  [0, 1, 72, 1], [0, 2, 76, 2], [1, 1, 81, 2], [1, 3, 79, 1], [2, 0, 79, 2], [2, 2, 76, 2], [3, 1, 74, 3],
  [4, 1, 72, 1], [4, 2, 76, 2], [5, 1, 81, 1], [5, 2, 84, 2], [6, 0, 81, 2], [6, 2, 79, 1], [6, 3, 76, 1], [7, 0, 74, 4],
]

const SONGS: Partial<Record<TrackId, Song>> = {
  nubes: {
    rms: 0.05, wet: 0.5,
    notes: () => [[pad, bars.flatMap((bar) => {
      // Entra un poco antes del compás, porque tarda en abrirse.
      const at = (when(bar, 0) - 0.7 + SONG_SECONDS) % SONG_SECONDS
      return [ROOTS[bar % 8], ...CHORDS[bar % 8]].map((midi, k): Note => ({ at, midi, length: BEAT * 4 * 1.5, gain: k ? 0.034 : 0.055 }))
    })]],
  },
  piano: {
    rms: 0.055, wet: 0.34,
    notes: () => {
      const melody = [THEME, ANSWER, THEME].flatMap((phrase, part) =>
        phrase.map(([bar, beat, midi, beats]): Note => ({
          at: when(part * 8 + bar, beat), midi, length: 1.6 + beats * 0.9, gain: beat === 0 ? 0.15 : 0.12, pan: 0.15,
        })))
      // En la última vuelta, las notas largas dejan un eco una octava arriba.
      const echo = THEME.filter(([, , , beats]) => beats >= 2).map(([bar, beat, midi]): Note => ({
        at: when(16 + bar, beat + 1 + SWING), midi: midi + 12, length: 2, gain: 0.035, pan: 0.35,
      }))
      const left = bars.map((bar): Note => ({ at: when(bar, 0), midi: ROOTS[bar % 8] + 12, length: 4, gain: 0.07, pan: -0.2 }))
      return [[softPiano, [...melody, ...echo, ...left]]]
    },
  },
  campanitas: {
    rms: 0.022, wet: 0.45,
    notes: () => {
      const pattern: [beat: number, tone: number][] = [[SWING, 0], [1 + SWING, 2], [2 + SWING, 1], [3, 3], [3 + SWING, 2]]
      return [[celesta, bars.filter((bar) => bar % 4 !== 3).flatMap((bar) =>
        pattern.map(([beat, tone], k): Note => ({
          at: when(bar, beat), midi: CHORDS[bar % 8][tone] + 24, length: 1.8, gain: 0.05 + (k % 2) * 0.015, pan: k % 2 ? 0.5 : -0.5,
        })))]]
    },
  },
  cuencos: {
    rms: 0.045, wet: 0.42,
    notes: () => [[bowl, bars.filter((bar) => bar % 2 === 0).map((bar): Note => ({
      at: when(bar, 0), midi: [57, 60, 57, 62][(bar / 2) % 4], length: 10, gain: 0.2, pan: (bar / 2) % 2 ? 0.35 : -0.35,
    }))]],
  },
  teclas: {
    rms: 0.045, wet: 0.16,
    notes: () => [[keys, bars.flatMap((bar) => [[0, 0.085, 2.6], [2 + SWING, 0.055, 1.5]].flatMap(([beat, gain, length]) =>
      CHORDS[bar % 8].map((midi, k): Note => ({ at: when(bar, beat) + k * 0.018, midi, length, gain, pan: -0.15 }))))]],
  },
  bajo: {
    rms: 0.06, wet: 0.04,
    notes: () => [[bass, bars.flatMap((bar): Note[] => [
      { at: when(bar, 0), midi: ROOTS[bar % 8], length: 2, gain: 0.26 },
      { at: when(bar, 2 + SWING), midi: ROOTS[bar % 8] + (bar % 2 ? 7 : 0), length: 1.2, gain: 0.17 },
    ])]],
  },
  ritmo: {
    rms: 0.045, wet: 0.08,
    notes: () => [],
    extra: (out) => {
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
      for (const bar of bars) {
        for (const b of [0, 2 + SWING]) kick(when(bar, b))
        for (const b of [1, 3]) hit(when(bar, b), 700, 2600, 0.16, 0.3)
        for (let e = 0; e < 8; e++) hit(when(bar, Math.floor(e / 2) + (e % 2 ? SWING : 0)), 6500, 12000, 0.05, e % 2 ? 0.03 : 0.05)
      }
    },
  },
}

const TAIL = 9 // segundos de cola que se suman al principio, para que la vuelta sea continua

const renderSong = (song: Song): Stereo => {
  const n = Math.round(SONG_SECONDS * RATE)
  const dry = stereo(SONG_SECONDS + TAIL)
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
