/** Modelo de la vela, sus límites, y la validación de todo lo que entra de afuera (memoria o archivo). */
import {
  BOTANICALS, FONTS, JARS, LABELS, MAX_SCENTS, MOLDS, SCENTS, STICKERS, TINTS, TOP_TEXTS, WAX_STYLES,
  type BotanicalId, type FontId, type JarId, type LabelId, type MoldId, type ScentId, type StickerId,
  type TintId, type TopText, type WaxStyle,
} from './catalog'
import { isLongRest, newSession, type Plan, type Session } from './session'

export type Topper = {
  id: string
  kind: MoldId | BotanicalId
  color: string | null // solo los moldes de cera llevan color
  x: number // -1 a 1, en radios de la vela
  z: number
  rot: number
  size: number
}

export type Sticker = { id: string; kind: StickerId; angle: number; y: number; rot: number; size: number }

export type Candle = {
  id: string
  purpose: string
  createdAt: number
  jar: JarId
  tint: TintId
  wax: { style: WaxStyle; a: string; b: string; glitter: boolean }
  toppers: Topper[]
  stickers: Sticker[]
  label: { design: LabelId; color: string; font: FontId }
  topText: TopText
  scents: ScentId[]
  plan: Plan
  session: Session
}

export const LIMITS = {
  purpose: 48,
  toppers: 16,
  stickers: 14,
  candles: 400,
  total: [5, 6000],
  focus: [5, 120],
  rest: [1, 60],
  longRest: [1, 120],
  longEvery: [2, 8],
  size: [0.6, 1.7],
} as const

export const newId = () => crypto.randomUUID()

export const newCandle = (now: number): Candle => ({
  id: newId(),
  purpose: '',
  createdAt: now,
  jar: 'recto',
  tint: 'claro',
  wax: { style: 'lisa', a: '#e59aa4', b: '#f3e6cc', glitter: false },
  toppers: [],
  stickers: [],
  label: { design: 'botica', color: '#ecdcb8', font: 'imprenta' },
  topText: 'nada',
  scents: [],
  plan: { totalMin: 100, focusMin: 25, restMin: 5, longRestMin: 15, longEvery: 0, strict: false },
  session: newSession(),
})

// ---------- Validación ----------
type Raw = Record<string, unknown>
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
const int = (v: unknown, [min, max]: readonly [number, number], fallback: number) =>
  Math.round(num(v, min, max, fallback))
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null)
const oneOf = <T extends object>(options: T, v: unknown, fallback: keyof T): keyof T =>
  typeof v === 'string' && Object.hasOwn(options, v) ? (v as keyof T) : fallback
const color = (v: unknown, fallback: string) =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback
const idOf = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : newId())
const list = (v: unknown, max: number) => (Array.isArray(v) ? v.filter(isRaw).slice(0, max) : [])

const parseTopper = (r: Raw): Topper[] => {
  const kind = String(r.kind)
  const isMold = Object.hasOwn(MOLDS, kind)
  if (!isMold && !Object.hasOwn(BOTANICALS, kind)) return []
  return [{
    id: idOf(r.id),
    kind: kind as Topper['kind'],
    color: isMold ? color(r.color, '#f3e6cc') : null,
    x: num(r.x, -1, 1, 0),
    z: num(r.z, -1, 1, 0),
    rot: num(r.rot, -100, 100, 0),
    size: num(r.size, ...LIMITS.size, 1),
  }]
}

const parseSticker = (r: Raw): Sticker[] =>
  Object.hasOwn(STICKERS, String(r.kind))
    ? [{
        id: idOf(r.id),
        kind: r.kind as StickerId,
        angle: num(r.angle, -100, 100, 0),
        y: num(r.y, 0, 4, 1),
        rot: num(r.rot, -100, 100, 0),
        size: num(r.size, ...LIMITS.size, 1),
      }]
    : []

const parsePlan = (v: unknown, base: Plan): Plan => {
  const r = isRaw(v) ? v : {}
  return {
    totalMin: int(r.totalMin, LIMITS.total, base.totalMin),
    focusMin: int(r.focusMin, LIMITS.focus, base.focusMin),
    restMin: int(r.restMin, LIMITS.rest, base.restMin),
    longRestMin: int(r.longRestMin, LIMITS.longRest, base.longRestMin),
    longEvery: r.longEvery === 0 ? 0 : int(r.longEvery, LIMITS.longEvery, base.longEvery),
    strict: r.strict === true,
  }
}

const parseSession = (v: unknown, plan: Plan): Session => {
  const empty = newSession()
  if (!isRaw(v)) return empty
  const max = plan.totalMin * 60_000
  const s: Session = {
    phase: 'apagada',
    burnedMs: num(v.burnedMs, 0, max, 0),
    partialMs: num(v.partialMs, 0, plan.focusMin * 60_000, 0),
    pomodoros: Math.round(num(v.pomodoros, 0, 10_000, 0)),
    litAt: null, restEndsAt: null, longRest: false, doneAt: null, leftAt: null, abandoned: v.abandoned === true,
  }
  // Cada fase necesita su hora. Si falta, la vela queda apagada y no se pierde lo hecho.
  if (v.phase === 'encendida' && time(v.litAt)) return { ...s, phase: 'encendida', litAt: time(v.litAt), leftAt: time(v.leftAt) }
  if (v.phase === 'descanso' && time(v.restEndsAt)) {
    // Las velas guardadas antes de este dato lo deducen del plan.
    const longRest = typeof v.longRest === 'boolean' ? v.longRest : isLongRest(s.pomodoros, plan)
    return { ...s, phase: 'descanso', longRest, restEndsAt: time(v.restEndsAt) }
  }
  if (v.phase === 'terminada' && time(v.doneAt)) return { ...s, phase: 'terminada', doneAt: time(v.doneAt), burnedMs: max }
  return s
}

export const parseCandle = (v: unknown): Candle | null => {
  if (!isRaw(v)) return null
  const base = newCandle(Date.now())
  const wax = isRaw(v.wax) ? v.wax : {}
  const label = isRaw(v.label) ? v.label : {}
  const plan = parsePlan(v.plan, base.plan)
  const scents = Array.isArray(v.scents) ? v.scents : []
  return {
    id: idOf(v.id),
    purpose: typeof v.purpose === 'string' ? v.purpose.slice(0, LIMITS.purpose) : '',
    createdAt: time(v.createdAt) ?? base.createdAt,
    jar: oneOf(JARS, v.jar, base.jar),
    tint: oneOf(TINTS, v.tint, base.tint),
    wax: {
      style: oneOf(WAX_STYLES, wax.style, base.wax.style),
      a: color(wax.a, base.wax.a),
      b: color(wax.b, base.wax.b),
      glitter: wax.glitter === true,
    },
    toppers: list(v.toppers, LIMITS.toppers).flatMap(parseTopper),
    stickers: list(v.stickers, LIMITS.stickers).flatMap(parseSticker),
    label: {
      design: oneOf(LABELS, label.design, base.label.design),
      color: color(label.color, base.label.color),
      font: oneOf(FONTS, label.font, base.label.font),
    },
    topText: oneOf(TOP_TEXTS, v.topText, base.topText),
    scents: [...new Set(scents)]
      .filter((s): s is ScentId => typeof s === 'string' && Object.hasOwn(SCENTS, s))
      .slice(0, MAX_SCENTS),
    plan,
    session: parseSession(v.session, plan),
  }
}

export const parseCandles = (v: unknown): Candle[] => {
  const seen = new Set<string>()
  return (Array.isArray(v) ? v : []).slice(0, LIMITS.candles).flatMap((raw) => {
    const c = parseCandle(raw)
    if (!c || seen.has(c.id)) return []
    seen.add(c.id)
    return [c]
  })
}
