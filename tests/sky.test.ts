import { describe, expect, it } from 'vitest'
import { nextAct, randomMoon, SKY_EVENTS, type SkyEvent } from '../src/domain/sky'

describe('sorpresas del cielo', () => {
  it('en una noche larga aparecen todas, sin repetir la anterior y con calma entre medio', () => {
    const seen = new Set<SkyEvent>()
    let now = 0
    let last: SkyEvent | null = null
    for (let i = 0; i < 300; i++) {
      const act = nextAct(Math.random, now, last)
      expect(act.events[0]).not.toBe(last)
      expect(act.start - now).toBeGreaterThanOrEqual(25)
      expect(act.end - act.start).toBeGreaterThanOrEqual(45)
      if (act.events.includes('lluvia')) expect(act.events).toEqual(['lluvia'])
      expect(new Set(act.events).size).toBe(act.events.length)
      act.events.forEach((e) => seen.add(e))
      last = act.events[0]
      now = act.end
    }
    expect(seen.size).toBe(SKY_EVENTS.length)
  })

  it('la luna cambia, entra en la ventana y no queda detrás del listón', () => {
    const moons = Array.from({ length: 300 }, () => randomMoon(Math.random))
    for (const m of moons) {
      expect(Math.abs(m.x - 0.5)).toBeGreaterThanOrEqual(0.1)
      expect(m.y + m.size).toBeLessThan(1)
      expect(Math.abs(m.phase)).toBeLessThanOrEqual(0.84)
    }
    expect(moons.some((m) => m.phase === 0)).toBe(true)
    expect(new Set(moons.map((m) => m.color)).size).toBe(4)
  })
})
