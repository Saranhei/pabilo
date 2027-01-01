import { describe, expect, it } from 'vitest'
import { LIMITS, newCandle, parseCandle, parseCandles } from '../src/domain/candle'
import { focusPhrase, PHRASE_COUNTS } from '../src/domain/phrases'

describe('validación de velas que vienen de afuera', () => {
  it('una vela válida pasa sin cambios', () => {
    const c = { ...newCandle(1_800_000_000_000), purpose: 'Estudiar' }
    expect(parseCandle(JSON.parse(JSON.stringify(c)))).toEqual(c)
  })

  it('reemplaza lo desconocido y recorta lo excesivo', () => {
    const c = parseCandle({
      id: '<script>', purpose: 'x'.repeat(500), jar: '__proto__', tint: 'constructor',
      wax: { a: 'red;background:url(//x)', style: 7 },
      toppers: [...Array(99)].map(() => ({ kind: 'osito', x: 1e9, size: NaN })).concat([{ kind: 'bomba' } as never]),
      stickers: 'no', scents: ['lavanda', 'lavanda', 'nafta', 'cafe', 'menta', 'rosas'], plan: { totalMin: -4, focusMin: 1e9 },
    })!
    expect(c.id).toMatch(/^[\w-]+$/)
    expect(c.purpose).toHaveLength(LIMITS.purpose)
    expect(c.jar).toBe('recto')
    expect(c.tint).toBe('claro')
    expect(c.wax.a).toMatch(/^#[0-9a-f]{6}$/)
    expect(c.toppers).toHaveLength(LIMITS.toppers)
    expect(c.toppers[0]).toMatchObject({ x: 1, size: 1 })
    expect(c.scents).toEqual(['lavanda', 'cafe', 'menta'])
    expect(c.plan).toMatchObject({ totalMin: 5, focusMin: 120 })
  })

  it('una sesión incompleta queda apagada, sin perder lo hecho', () => {
    const c = parseCandle({ session: { phase: 'encendida', burnedMs: 1_500_000, pomodoros: 1 } })!
    expect(c.session).toMatchObject({ phase: 'apagada', burnedMs: 1_500_000, pomodoros: 1 })
  })

  it('descarta basura y velas repetidas', () => {
    expect(parseCandles('hola')).toEqual([])
    expect(parseCandles([null, 3, { id: 'a' }, { id: 'a' }])).toHaveLength(1)
  })
})

describe('frases', () => {
  it('recorre todas antes de repetir y nombra el propósito', () => {
    const seen = Array.from({ length: PHRASE_COUNTS.focus }, (_, i) => focusPhrase(3, i, 'Leer', 1e7))
    expect(new Set(seen).size).toBe(PHRASE_COUNTS.focus)
    expect(seen.some((f) => f.includes('«Leer»'))).toBe(true)
    expect(seen.join()).not.toContain('{p}')
  })
})
