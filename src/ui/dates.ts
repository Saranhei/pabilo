import type { Candle } from '../domain/candle'
import { burnedMs, duration } from '../domain/session'

const LONG = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })
export const longDate = (t: number) => LONG.format(t)

/** La historia de una vela en dos renglones: cuándo se creó y cuándo se terminó, o cuánto le falta. */
export const story = (c: Candle, now: number): [string, string] => {
  const { session: s, plan } = c
  const made = `Creada el ${longDate(c.createdAt)}`
  if (s.phase === 'terminada') return [made, `Terminada el ${longDate(s.doneAt!)}`]
  const left = duration(Math.ceil(plan.totalMin - burnedMs(s, plan, now) / 60_000))
  return [made, s.phase === 'encendida' ? `Encendida ahora, quedan ${left}` : `Le quedan ${left} de cera`]
}

const SHORT = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'numeric', year: '2-digit' })

/** Lo mismo, en versión cortita, para la nubecita de pensamiento. */
export const thought = (c: Candle, now: number): string[] => {
  const { session: s, plan } = c
  const made = `Creada ${SHORT.format(c.createdAt)}`
  const lines = s.phase === 'terminada'
    ? [made, `Terminada ${SHORT.format(s.doneAt!)}`, duration(plan.totalMin)]
    : [made, `Quedan ${duration(Math.ceil(plan.totalMin - burnedMs(s, plan, now) / 60_000))}`]
  // Sin etiqueta, la vela no dice para qué es: lo piensa.
  return c.label.design === 'ninguna' ? [c.purpose, ...lines] : lines
}
