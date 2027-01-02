/**
 * El reloj de la vela. Son funciones puras: reciben el estado y la hora, y devuelven el estado nuevo.
 * Nunca cuentan segundos con un temporizador: comparan horas. Por eso la cuenta es exacta aunque el
 * celular duerma la pestaña o se cierre la app.
 */

const MIN = 60_000

export type Plan = {
  totalMin: number // tiempo de concentración destinado a toda la vela (los descansos no cuentan)
  focusMin: number
  restMin: number
  longRestMin: number
  longEvery: number // cada cuántos pomodoros toca el descanso largo; 0 = nunca
  strict: boolean // modo compromiso: salir de la ventana apaga la vela
}

export type Session = {
  phase: 'apagada' | 'encendida' | 'descanso' | 'terminada'
  burnedMs: number // pomodoros completos
  partialMs: number // lo que ya ardió del pomodoro actual, antes de la última pausa
  pomodoros: number
  litAt: number | null
  restEndsAt: number | null
  longRest: boolean // el descanso actual es el largo
  doneAt: number | null
  leftAt: number | null // modo compromiso: cuándo salió, si todavía no volvió
  abandoned: boolean // se apagó porque salió
}

export type SessionEvent = 'pomodoro' | 'descansoListo' | 'terminada' | 'abandonada'

export const newSession = (): Session => ({
  phase: 'apagada', burnedMs: 0, partialMs: 0, pomodoros: 0, litAt: null, restEndsAt: null, longRest: false, doneAt: null, leftAt: null, abandoned: false,
})

export const totalMs = (p: Plan) => p.totalMin * MIN

/** Duración del pomodoro actual. El último puede ser más corto, si el total no es múltiplo. */
export const currentPomodoroMs = (s: Session, p: Plan) =>
  Math.max(0, Math.min(p.focusMin * MIN, totalMs(p) - s.burnedMs))

export const pomodoroElapsed = (s: Session, p: Plan, now: number) => {
  const running = s.phase === 'encendida' && s.litAt !== null ? Math.max(0, now - s.litAt) : 0
  return Math.min(currentPomodoroMs(s, p), s.partialMs + running)
}

export const burnedMs = (s: Session, p: Plan, now: number) =>
  Math.min(totalMs(p), s.burnedMs + pomodoroElapsed(s, p, now))

export const progress = (s: Session, p: Plan, now: number) =>
  s.phase === 'terminada' ? 1 : burnedMs(s, p, now) / totalMs(p)

export const pomodorosTotal = (s: Session, p: Plan) =>
  s.pomodoros + Math.ceil(Math.max(0, totalMs(p) - s.burnedMs) / (p.focusMin * MIN))

/** Milisegundos que muestra el reloj grande: lo que falta del pomodoro o del descanso. */
export const remainingMs = (s: Session, p: Plan, now: number) =>
  s.phase === 'descanso' && s.restEndsAt !== null
    ? Math.max(0, s.restEndsAt - now)
    : currentPomodoroMs(s, p) - pomodoroElapsed(s, p, now)

/** Durante el descanso la mecha no prende: esa es la regla que obliga a descansar. */
export const canLight = (s: Session) => s.phase === 'apagada'

export const light = (s: Session, now: number): Session =>
  canLight(s) ? { ...s, phase: 'encendida', litAt: now, leftAt: null, abandoned: false } : s

export const snuff = (s: Session, p: Plan, now: number): Session =>
  s.phase === 'encendida'
    ? { ...s, phase: 'apagada', partialMs: pomodoroElapsed(s, p, now), litAt: null, leftAt: null }
    : s

/** Margen para volver, en el modo compromiso: un clic afuera sin querer no apaga nada. */
export const GRACE_MS = 5000

export const leave = (s: Session, p: Plan, now: number): Session =>
  p.strict && s.phase === 'encendida' && s.leftAt === null ? { ...s, leftAt: now } : s

/** Volvió. Si se pasó del margen no hace nada: `advance` se ocupa de apagarla. */
export const comeBack = (s: Session, now: number): Session =>
  s.leftAt !== null && now - s.leftAt < GRACE_MS ? { ...s, leftAt: null } : s

export const isLongRest = (pomodoros: number, p: Plan) => p.longEvery > 0 && pomodoros % p.longEvery === 0

/** Cambia el descanso largo por el común. Lo que ya descansaste cuenta. */
export const shortenRest = (s: Session, p: Plan): Session =>
  s.phase === 'descanso' && s.longRest && s.restEndsAt !== null
    ? { ...s, longRest: false, restEndsAt: s.restEndsAt - Math.max(0, p.longRestMin - p.restMin) * MIN }
    : s

/** Minutos de punta a punta, con los descansos del medio, para una vela nueva con este plan. */
export const totalWithRests = (p: Plan) => {
  const pomodoros = Math.ceil(p.totalMin / p.focusMin)
  let min = p.totalMin
  for (let i = 1; i < pomodoros; i++) min += isLongRest(i, p) ? p.longRestMin : p.restMin
  return min
}

/** Avanza el estado hasta `now` y cuenta qué pasó en el medio. */
export const advance = (s: Session, p: Plan, now: number): { session: Session; events: SessionEvent[] } => {
  const events: SessionEvent[] = []
  let next = s

  if (next.phase === 'encendida' && next.litAt !== null) {
    const length = currentPomodoroMs(next, p)
    const endsAt = next.litAt + length - next.partialMs
    // En el modo compromiso la vela arde hasta que vence el margen, aunque nos enteremos más tarde.
    const outAt = p.strict && next.leftAt !== null ? next.leftAt + GRACE_MS : Infinity
    if (outAt < endsAt) {
      if (now >= outAt) {
        next = { ...snuff(next, p, outAt), abandoned: true }
        events.push('abandonada')
      }
    } else if (now >= endsAt) {
      const burned = next.burnedMs + length
      const pomodoros = next.pomodoros + 1
      const closed = { ...next, burnedMs: burned, pomodoros, partialMs: 0, litAt: null, leftAt: null }
      if (burned >= totalMs(p)) {
        next = { ...closed, phase: 'terminada', doneAt: endsAt }
        events.push('terminada')
      } else {
        const longRest = isLongRest(pomodoros, p)
        next = { ...closed, phase: 'descanso', longRest, restEndsAt: endsAt + (longRest ? p.longRestMin : p.restMin) * MIN }
        events.push('pomodoro')
      }
    }
  }

  if (next.phase === 'descanso' && next.restEndsAt !== null && now >= next.restEndsAt) {
    next = { ...next, phase: 'apagada', restEndsAt: null, longRest: false }
    events.push('descansoListo')
  }
  return { session: next, events }
}

export const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export const duration = (min: number) => {
  const m = Math.round(min)
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h === 0) return `${r} min`
  return r === 0 ? `${h} h` : `${h} h ${r} min`
}
