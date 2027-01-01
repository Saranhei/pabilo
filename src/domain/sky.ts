/** Qué pasa en el cielo de la salita. Puro azar con reglas; el dibujo está en scene/night.ts. */

export const SKY_EVENTS = ['lluvia', 'estrellas', 'aurora', 'linternas', 'luciernagas'] as const
export type SkyEvent = (typeof SKY_EVENTS)[number]
export type Moon = { x: number; y: number; size: number; phase: number; color: string }
type Random = () => number

/** Segundos que dura cada cosa: mínimo y máximo. */
const LENGTH: Record<SkyEvent, [number, number]> = {
  lluvia: [70, 150], estrellas: [45, 80], aurora: [80, 150], linternas: [70, 110], luciernagas: [80, 150],
}
/** Las que se pueden ver juntas. La lluvia viene siempre sola: las nubes tapan el cielo. */
const TOGETHER: Partial<Record<SkyEvent, SkyEvent[]>> = {
  estrellas: ['luciernagas', 'aurora'], aurora: ['luciernagas', 'estrellas'], linternas: ['luciernagas'], luciernagas: ['estrellas', 'aurora', 'linternas'],
}
const between = (rnd: Random, [a, b]: readonly [number, number]) => a + rnd() * (b - a)
const pick = <T>(rnd: Random, list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]

export type Act = { events: SkyEvent[]; start: number; end: number }

/** Lo próximo que va a pasar. Nunca repite lo que acaba de pasar, y deja un rato de calma antes. */
export const nextAct = (rnd: Random, now: number, last: SkyEvent | null, calm: readonly [number, number] = [25, 70]): Act => {
  const main = pick(rnd, SKY_EVENTS.filter((e) => e !== last))
  const friends = TOGETHER[main] ?? []
  const events = friends.length > 0 && rnd() < 0.3 ? [main, pick(rnd, friends)] : [main]
  const start = now + between(rnd, calm)
  return { events, start, end: start + between(rnd, LENGTH[main]) }
}

/** `phase` va de -1 a 1: 0 es llena, los extremos son casi nueva, y el signo dice de qué lado se ilumina. */
export const randomMoon = (rnd: Random): Moon => {
  const tint = rnd()
  return {
    // Nunca justo detrás del listón del medio de la ventana.
    x: rnd() < 0.5 ? between(rnd, [0.24, 0.4]) : between(rnd, [0.6, 0.76]),
    y: between(rnd, [0.7, 0.87]),
    size: between(rnd, [0.05, 0.088]),
    phase: rnd() < 0.25 ? 0 : between(rnd, [-0.84, 0.84]),
    color: tint < 0.6 ? '#f6efd8' : tint < 0.85 ? '#f7d48a' : tint < 0.95 ? '#bcd4f2' : '#e88a5e',
  }
}
