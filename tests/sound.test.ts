import { expect, it } from 'vitest'
import { RATE, renderTrack } from '../src/audio/synth'

// Sin parlantes, esto es lo que se puede asegurar: que suena, que no satura y que da la vuelta sin chasquido.
const IDS = ['mecha', 'lluvia', 'mar', 'viento', 'grillos', 'marron', 'nubes', 'piano', 'cuencos', 'lofi'] as const

it.each(IDS)('%s suena parejo y sin saturar', (id) => {
  for (const ch of renderTrack(id)) {
    let peak = 0
    let sum = 0
    let step = 0
    for (let i = 0; i < ch.length; i++) {
      peak = Math.max(peak, Math.abs(ch[i]))
      sum += ch[i] ** 2
      if (i > 0) step = Math.max(step, Math.abs(ch[i] - ch[i - 1]))
    }
    expect(ch.length).toBeGreaterThan(15 * RATE)
    expect(peak).toBeLessThan(0.95)
    expect(Math.sqrt(sum / ch.length)).toBeGreaterThan(0.005)
    expect(Math.abs(ch[0] - ch[ch.length - 1])).toBeLessThanOrEqual(step)
  }
})
