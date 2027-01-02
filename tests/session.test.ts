import { describe, expect, it } from 'vitest'
import {
  advance, burnedMs, comeBack, GRACE_MS, leave, canLight, clock, duration, light, newSession, pomodorosTotal, progress, remainingMs, shortenRest, snuff, totalWithRests, type Plan,
} from '../src/domain/session'

const MIN = 60_000
const T0 = 1_800_000_000_000
const plan: Plan = { totalMin: 60, focusMin: 25, restMin: 5, longRestMin: 15, longEvery: 2, strict: false }

describe('reloj de la vela', () => {
  it('gasta cera solo mientras está encendida', () => {
    const lit = light(newSession(), T0)
    expect(burnedMs(lit, plan, T0 + 10 * MIN)).toBe(10 * MIN)
    const off = snuff(lit, plan, T0 + 10 * MIN)
    expect(burnedMs(off, plan, T0 + 500 * MIN)).toBe(10 * MIN)
    const again = light(off, T0 + 500 * MIN)
    expect(remainingMs(again, plan, T0 + 505 * MIN)).toBe(10 * MIN)
  })

  it('al terminar el pomodoro apaga la mecha y no deja encender hasta que pase el descanso', () => {
    const { session, events } = advance(light(newSession(), T0), plan, T0 + 25 * MIN)
    expect(events).toEqual(['pomodoro'])
    expect(session.phase).toBe('descanso')
    expect(canLight(session)).toBe(false)
    expect(light(session, T0 + 26 * MIN)).toBe(session)
    const after = advance(session, plan, T0 + 30 * MIN)
    expect(after.events).toEqual(['descansoListo'])
    expect(canLight(after.session)).toBe(true)
  })

  it('usa el descanso largo cuando toca', () => {
    let s = advance(light(newSession(), T0), plan, T0 + 30 * MIN).session
    s = advance(light(s, T0 + 30 * MIN), plan, T0 + 55 * MIN).session
    expect(s.restEndsAt).toBe(T0 + 70 * MIN)
  })

  it('el último pomodoro es más corto si el total no es múltiplo, y ahí termina la vela', () => {
    const s = { ...newSession(), burnedMs: 50 * MIN, pomodoros: 2 }
    expect(pomodorosTotal(s, plan)).toBe(3)
    expect(remainingMs(s, plan, T0)).toBe(10 * MIN)
    const { session, events } = advance(light(s, T0), plan, T0 + 10 * MIN)
    expect(events).toEqual(['terminada'])
    expect(session).toMatchObject({ phase: 'terminada', pomodoros: 3, doneAt: T0 + 10 * MIN })
    expect(progress(session, plan, T0)).toBe(1)
  })

  it('con la app cerrada muchas horas, cuenta un pomodoro y nada más', () => {
    const { session, events } = advance(light(newSession(), T0), plan, T0 + 600 * MIN)
    expect(events).toEqual(['pomodoro', 'descansoListo'])
    expect(session).toMatchObject({ phase: 'apagada', pomodoros: 1, burnedMs: 25 * MIN })
  })

  it('no retrocede si cambia la hora del dispositivo', () => {
    expect(burnedMs(light(newSession(), T0), plan, T0 - 90 * MIN)).toBe(0)
  })

  it('escribe el tiempo de forma legible', () => {
    expect(clock(25 * MIN)).toBe('25:00')
    expect(clock(59_001)).toBe('01:00')
    expect(clock(90 * MIN)).toBe('1:30:00')
    expect(duration(45)).toBe('45 min')
    expect(duration(100)).toBe('1 h 40 min')
    expect(duration(120)).toBe('2 h')
  })
})

describe('descanso largo', () => {
  const short: Plan = { totalMin: 25, focusMin: 5, restMin: 1, longRestMin: 15, longEvery: 0, strict: false }

  /** Corre la vela entera, encendiendo apenas se puede, y devuelve los minutos de cada descanso. */
  const rests = (p: Plan) => {
    const found: number[] = []
    let s = newSession()
    let now = T0
    while (s.phase !== 'terminada') {
      const r = advance(light(s, now), p, now + p.focusMin * MIN)
      now += p.focusMin * MIN
      s = r.session
      if (s.phase !== 'descanso') continue
      found.push((s.restEndsAt! - now) / MIN)
      now = s.restEndsAt!
      s = advance(s, p, now).session
    }
    return { found, minutes: (now - T0) / MIN }
  }

  it('desactivado, 25 min en pomodoros de 5 descansa siempre 1 minuto, también antes del último', () => {
    expect(rests(short)).toEqual({ found: [1, 1, 1, 1], minutes: 29 })
    expect(totalWithRests(short)).toBe(29)
  })

  it('activado, toca donde corresponde y el total anunciado coincide', () => {
    const p = { ...short, longEvery: 4 }
    expect(rests(p)).toEqual({ found: [1, 1, 1, 15], minutes: 43 })
    expect(totalWithRests(p)).toBe(43)
  })

  it('se puede acortar una sola vez, y lo descansado cuenta', () => {
    const p = { ...short, longEvery: 4 }
    const s = { ...newSession(), phase: 'descanso' as const, pomodoros: 4, burnedMs: 20 * MIN, longRest: true, restEndsAt: T0 + 9 * MIN }
    const cut = shortenRest(s, p)
    expect(shortenRest(cut, p)).toBe(cut)
    expect(advance(cut, p, T0).events).toEqual(['descansoListo'])
  })
})

describe('modo compromiso', () => {
  const strict: Plan = { ...plan, strict: true }
  const lit = light(newSession(), T0)

  it('salir la apaga al vencer el margen, y guarda lo que ardió hasta ahí', () => {
    const out = leave(lit, strict, T0 + 10 * MIN)
    expect(advance(out, strict, T0 + 10 * MIN + GRACE_MS - 1).events).toEqual([])
    // Aunque la app se entere una hora después, no cuenta el rato que no estuvo.
    const { session, events } = advance(out, strict, T0 + 70 * MIN)
    expect(events).toEqual(['abandonada'])
    expect(session).toMatchObject({ phase: 'apagada', partialMs: 10 * MIN + GRACE_MS, pomodoros: 0, abandoned: true, leftAt: null })
    expect(light(session, T0 + 71 * MIN).abandoned).toBe(false)
  })

  it('volver dentro del margen no la apaga, y volver tarde no la salva', () => {
    const out = leave(lit, strict, T0 + MIN)
    expect(advance(comeBack(out, T0 + MIN + 3000), strict, T0 + 2 * MIN).session.phase).toBe('encendida')
    expect(comeBack(out, T0 + 2 * MIN)).toBe(out)
  })

  it('si el pomodoro terminaba dentro del margen, cuenta', () => {
    const out = leave(lit, strict, T0 + 25 * MIN - 2000)
    expect(advance(out, strict, T0 + 26 * MIN).events).toEqual(['pomodoro'])
  })

  it('sin el modo activado, o en el descanso, se puede salir tranquila', () => {
    expect(leave(lit, plan, T0 + MIN)).toBe(lit)
    const rest = advance(lit, strict, T0 + 25 * MIN).session
    expect(leave(rest, strict, T0 + 26 * MIN)).toBe(rest)
  })
})
