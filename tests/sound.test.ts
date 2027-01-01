import { expect, it } from 'vitest'
import { RATE, renderTrack } from '../src/audio/synth'

// Sin parlantes, esto es lo que se puede asegurar: que suena, que no satura y que da la vuelta sin chasquido.
const MUSIC = ['piano', 'campanitas', 'nubes', 'cuencos', 'teclas', 'bajo', 'ritmo'] as const
const IDS = ['mecha', 'lluvia', 'mar', 'viento', 'grillos', 'marron', ...MUSIC] as const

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

it('la mecha deja silencio entre chasquidos, sin ruido continuo atrás', () => {
  const [left] = renderTrack('mecha')
  const frame = RATE / 50
  const loud = Array.from({ length: Math.floor(left.length / frame) }, (_, i) =>
    Math.max(...left.subarray(i * frame, (i + 1) * frame).map(Math.abs))).sort((a, b) => a - b)
  expect(loud[Math.floor(loud.length * 0.4)]).toBeLessThan(0.001)
  expect(loud[loud.length - 1]).toBeGreaterThan(0.3)
})

it('las capas de música duran exactamente lo mismo, para no desfasarse nunca', () => {
  expect(new Set(MUSIC.map((id) => renderTrack(id)[0].length)).size).toBe(1)
})

it('todas las capas juntas a volumen medio no saturan', () => {
  const layers = MUSIC.map((id) => renderTrack(id)[0])
  let peak = 0
  for (let i = 0; i < layers[0].length; i++) peak = Math.max(peak, Math.abs(layers.reduce((n, l) => n + l[i], 0)))
  expect(peak * 0.5 ** 1.6 * 1.7).toBeLessThan(0.9)
})
