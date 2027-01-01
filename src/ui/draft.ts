/** La vela que se está armando. Se guarda aparte, para no perderla si se cierra la página. */
import { newCandle, newId, parseCandle, type Candle } from '../domain/candle'
import { BOTANICALS, JARS, keysOf, LABEL_COLORS, LABELS, MOLDS, SCENTS, TINTS, WAX_COLORS, WAX_STYLES } from '../domain/catalog'

const KEY = 'pabilo.borrador'

export const loadDraft = (): Candle => {
  try {
    const c = parseCandle(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
    if (c) return c
  } catch {
    // Borrador ilegible: se arranca de cero.
  }
  return starter()
}
export const saveDraft = (c: Candle | null) => {
  try {
    if (c) localStorage.setItem(KEY, JSON.stringify(c))
    else localStorage.removeItem(KEY)
  } catch {
    // Sin memoria disponible, el borrador vive mientras la página esté abierta.
  }
}

/** La vela de muestra con la que abre el taller. */
export const starter = (): Candle => {
  const c = newCandle(Date.now())
  const put = (kind: Candle['toppers'][number]['kind'], x: number, z: number, rot: number, color: string | null = null, size = 1) =>
    ({ id: newId(), kind, color, x, z, rot, size })
  return {
    ...c,
    wax: { style: 'degrade', a: '#e59aa4', b: '#8c2438', glitter: false },
    toppers: [
      put('naranja', 0.5, 0.14, 0.3), put('lavanda', -0.5, 0.02, 0.75, null, 1.15), put('rosa', 0.12, 0.58, 0, '#f3e6cc', 1.05), put('anis', -0.34, 0.56, 0.4, null, 0.8),
      put('rosaSeca', 0.12, -0.6, 2, null, 1.1),
    ],
    scents: ['naranja', 'lavanda'],
  }
}

const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]

/** Una combinación al azar. Respeta el propósito y los tiempos ya elegidos. */
export const surprise = (c: Candle): Candle => {
  const turn = Math.random() * 6
  const n = 4 + Math.floor(Math.random() * 3)
  const kinds = [any(keysOf(MOLDS)), ...Array.from({ length: n - 1 }, () => any([...keysOf(BOTANICALS), ...keysOf(BOTANICALS), ...keysOf(MOLDS)]))]
  return {
    ...c,
    jar: any(keysOf(JARS)),
    tint: any(['claro', 'claro', 'claro', ...keysOf(TINTS)] as const),
    wax: { style: any(keysOf(WAX_STYLES)), a: any(WAX_COLORS), b: any(WAX_COLORS), glitter: Math.random() < 0.25 },
    toppers: kinds.map((kind, i) => {
      const a = turn + (i / n) * Math.PI * 2
      return { id: newId(), kind, color: kind in MOLDS ? any(WAX_COLORS) : null, x: Math.sin(a) * 0.56, z: Math.cos(a) * 0.56, rot: Math.random() * 6, size: 0.95 + Math.random() * 0.25 }
    }),
    label: { ...c.label, design: any(keysOf(LABELS).filter((l) => l !== 'ninguna')), color: any(LABEL_COLORS) },
    scents: [...new Set([any(keysOf(SCENTS)), any(keysOf(SCENTS))])],
  }
}
