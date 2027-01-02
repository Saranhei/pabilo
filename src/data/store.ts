/** Estado de la app: velas y ajustes, guardados en este navegador. No hay servidor ni cuentas. */
import { useSyncExternalStore } from 'react'
import { LIMITS, parseCandles, type Candle } from '../domain/candle'
import { advance, comeBack, leave, light, shortenRest, snuff, type SessionEvent } from '../domain/session'

const KEY = 'pabilo.v1'

export const TRACKS = [
  'mecha', 'lluvia', 'mar', 'viento', 'grillos', 'marron',
  'piano', 'campanitas', 'nubes', 'cuencos', 'teclas', 'bajo', 'ritmo',
] as const
export type TrackId = (typeof TRACKS)[number]

export type Settings = {
  volumes: Record<TrackId, number> // 0 = apagado
  phrases: boolean
  phraseEveryMin: number
  chime: boolean
  notify: boolean
}
export type State = { candles: Candle[]; settings: Settings }

const defaultSettings = (): Settings => ({
  volumes: Object.fromEntries(TRACKS.map((t) => [t, t === 'mecha' ? 0.5 : 0])) as Settings['volumes'],
  phrases: true,
  phraseEveryMin: 3,
  chime: true,
  notify: false,
})

export const parseState = (v: unknown): State => {
  const raw = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>
  const s = (typeof raw.settings === 'object' && raw.settings !== null ? raw.settings : {}) as Record<string, unknown>
  const vols = (typeof s.volumes === 'object' && s.volumes !== null ? s.volumes : {}) as Record<string, unknown>
  const base = defaultSettings()
  for (const t of TRACKS) {
    const n = vols[t]
    if (typeof n === 'number' && n >= 0 && n <= 1) base.volumes[t] = n
  }
  // La pista «lofi» de la primera versión ahora son tres capas.
  if (typeof vols.lofi === 'number' && vols.lofi > 0 && vols.lofi <= 1) {
    for (const t of ['teclas', 'bajo', 'ritmo'] as const) if (vols[t] === undefined) base.volumes[t] = vols.lofi
  }
  const every = s.phraseEveryMin
  return {
    candles: parseCandles(raw.candles),
    settings: {
      ...base,
      phrases: s.phrases !== false,
      phraseEveryMin: typeof every === 'number' && every >= 1 && every <= 15 ? Math.round(every) : base.phraseEveryMin,
      chime: s.chime !== false,
      notify: s.notify === true,
    },
  }
}

const load = (): State => {
  try {
    return parseState(JSON.parse(localStorage.getItem(KEY) ?? '{}'))
  } catch {
    return parseState({})
  }
}

let state = load()
let saveFailed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const commit = (next: State) => {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    saveFailed = false
  } catch {
    saveFailed = true // modo privado o memoria llena: la app sigue, y la pantalla lo avisa
  }
  emit()
}

// Otra pestaña guardó: tomamos su versión para no pisarla.
addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  state = load()
  emit()
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const useStore = () => useSyncExternalStore(subscribe, () => state)
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => saveFailed)
export const getState = () => state

const mapCandles = (f: (c: Candle) => Candle) => commit({ ...state, candles: state.candles.map(f) })

export const actions = {
  saveCandle: (candle: Candle) => {
    const exists = state.candles.some((c) => c.id === candle.id)
    if (!exists && state.candles.length >= LIMITS.candles) return false
    commit({
      ...state,
      candles: exists ? state.candles.map((c) => (c.id === candle.id ? candle : c)) : [candle, ...state.candles],
    })
    return true
  },
  deleteCandle: (id: string) => commit({ ...state, candles: state.candles.filter((c) => c.id !== id) }),
  /** Arde una sola vela por vez: prender una apaga la que estaba encendida. */
  light: (id: string, now: number) =>
    mapCandles((c) => ({ ...c, session: c.id === id ? light(c.session, now) : snuff(c.session, c.plan, now) })),
  snuff: (id: string, now: number) =>
    mapCandles((c) => (c.id === id ? { ...c, session: snuff(c.session, c.plan, now) } : c)),
  shortenRest: (id: string) =>
    mapCandles((c) => (c.id === id ? { ...c, session: shortenRest(c.session, c.plan) } : c)),
  /** Salió de la ventana o volvió. Solo importa si arde una vela en modo compromiso. */
  presence: (here: boolean, now: number) => {
    const c = state.candles.find((q) => q.plan.strict && q.session.phase === 'encendida')
    if (!c) return
    const session = here ? comeBack(c.session, now) : leave(c.session, c.plan, now)
    if (session !== c.session) mapCandles((q) => (q.id === c.id ? { ...q, session } : q))
  },
  tick: (now: number): { candle: Candle; event: SessionEvent }[] => {
    const happened: { candle: Candle; event: SessionEvent }[] = []
    const candles = state.candles.map((c) => {
      const { session, events } = advance(c.session, c.plan, now)
      if (session === c.session) return c
      const candle = { ...c, session }
      events.forEach((event) => happened.push({ candle, event }))
      return candle
    })
    if (happened.length > 0) commit({ ...state, candles })
    return happened
  },
  settings: (patch: Partial<Settings>) => commit({ ...state, settings: { ...state.settings, ...patch } }),
  /** Suma las velas de una copia. Si una ya existe, queda la que más tiempo ardió. */
  importCandles: (incoming: Candle[]) => {
    const byId = new Map(state.candles.map((c) => [c.id, c]))
    let changed = 0
    for (const c of incoming) {
      const mine = byId.get(c.id)
      if (!mine || c.session.burnedMs + c.session.partialMs > mine.session.burnedMs + mine.session.partialMs) {
        byId.set(c.id, c)
        changed++
      }
    }
    commit({ ...state, candles: [...byId.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, LIMITS.candles) })
    return changed
  },
}
