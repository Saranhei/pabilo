/**
 * Velas ya armadas: se elige una, se escribe el propósito y listo.
 * Para sumar otra, agregá un renglón a PRESETS. Las posiciones van en radios de la vela (-1 a 1).
 */
import { newId, type Candle } from './candle'
import type { BotanicalId, FontId, JarId, LabelId, MoldId, ScentId, StickerId, TintId, TopText, WaxStyle } from './catalog'

export type Look = Pick<Candle, 'jar' | 'tint' | 'wax' | 'toppers' | 'stickers' | 'label' | 'topText' | 'scents'>

type Top = [kind: BotanicalId, x: number, z: number, rot: number, size?: number] | [kind: MoldId, x: number, z: number, rot: number, size: number, color: string]
type Stuck = [kind: StickerId, angle: number, y: number, rot: number]
type Recipe = {
  jar: JarId
  tint?: TintId
  wax: [WaxStyle, string, string?, 'brillitos'?]
  top: Top[]
  stickers?: Stuck[]
  label: [LabelId, string, FontId]
  topText?: TopText
  scents: ScentId[]
}

const RECIPES = {
  Bosque: {
    jar: 'mermelada', wax: ['degrade', '#8ea66b', '#3f5b45'], label: ['kraft', '#c79f6b', 'mano'], scents: ['eucalipto', 'lluvia'],
    top: [['hongo', 0.42, 0.34, 0.2, 1.15, '#cf4a3a'], ['eucalipto', -0.5, 0.05, 0.5, 1.1], ['romero', 0.15, -0.56, 1.4], ['hongo', -0.08, 0.58, -0.4, 0.75, '#e8893b']],
    stickers: [['hongo', 0.78, 1.2, -0.15]],
  },
  Aquelarre: {
    jar: 'boticario', tint: 'humo', wax: ['marmolada', '#6d4b8d', '#3a2c31', 'brillitos'], label: ['noche', '#4b3550', 'almacen'], scents: ['sandalo', 'canela'],
    top: [['luna', 0.45, 0.2, 0.3, 1.2, '#f2c14e'], ['anis', -0.42, 0.35, 0], ['lavanda', -0.25, -0.5, 1.2], ['estrella', 0.22, -0.52, 0.2, 0.8, '#f2c14e']],
    stickers: [['ojo', -0.8, 1.22, 0.12], ['luna', 0.8, 0.5, -0.1]],
  },
  'Hora del té': {
    jar: 'taza', wax: ['lisa', '#f3e6cc'], label: ['ovalo', '#d9929a', 'carta'], scents: ['vainilla', 'rosas'],
    top: [['rosaSeca', 0.42, 0.3, 0.2, 1.05], ['manzanilla', -0.45, 0.28, 0.4], ['petalos', -0.05, -0.55, 1]],
    stickers: [['taza', 0.76, 1.02, -0.12]],
  },
  Cítrica: {
    jar: 'recto', wax: ['capas', '#f2c14e', '#e8893b'], label: ['fosforo', '#c44a35', 'redonda'], scents: ['naranja', 'menta'],
    top: [['naranja', 0.46, 0.22, 0, 1.1], ['limon', -0.46, 0.22, 0.5, 1.1], ['naranja', 0.02, -0.56, 1, 0.95], ['canela', 0, 0.6, 1.5, 0.75]],
    stickers: [['sol', 0.84, 1.42, 0.1], ['limon', -0.84, 0.5, -0.15]],
  },
  Rosedal: {
    jar: 'copon', wax: ['degrade', '#e59aa4', '#8c2438'], label: ['botica', '#ecdcb8', 'carta'], scents: ['rosas', 'jazmin'],
    top: [['rosa', 0.44, 0.24, 0, 1.15, '#f3e6cc'], ['rosaSeca', -0.45, 0.2, 1, 1.1], ['rosa', 0.02, -0.55, 2, 1.1, '#e59aa4'], ['petalos', 0, 0.58, 0.4, 0.8]],
  },
  Lavandas: {
    jar: 'estriado', wax: ['marmolada', '#c9a0d0', '#f3e6cc'], label: ['kraft', '#ecdcb8', 'mano'], scents: ['lavanda', 'vainilla'],
    top: [['lavanda', -0.48, 0.05, 0.6, 1.15], ['lavanda', 0.46, -0.12, -0.5, 1.1], ['mariposa', 0.28, 0.5, 0.3, 1, '#6d4b8d'], ['aciano', -0.1, 0.6, 0, 0.8]],
  },
  Cafetería: {
    jar: 'lata', tint: 'humo', wax: ['lisa', '#6b4431'], label: ['fosforo', '#d9a032', 'almacen'], scents: ['cafe', 'canela'],
    top: [['cafe', 0.42, 0.28, 0, 1.15], ['canela', -0.46, 0.15, 0.3, 1.05], ['cafe', -0.05, -0.55, 2], ['anis', 0.02, 0.6, 0, 0.8]],
    stickers: [['taza', 0.84, 0.8, -0.1]],
  },
  Marina: {
    jar: 'octogonal', tint: 'azul', wax: ['capas', '#7fb0b5', '#f3e6cc'], label: ['cinta', '#ecdcb8', 'imprenta'], scents: ['eucalipto', 'menta'],
    top: [['conchita', 0.44, 0.3, 0.3, 1.1, '#f3e6cc'], ['conchita', -0.42, 0.34, -0.5, 0.95, '#e59aa4'], ['estrella', -0.05, -0.54, 0.4, 1.1, '#e8893b']],
  },
  'Siesta de gato': {
    jar: 'recto', wax: ['lisa', '#e8893b'], label: ['ovalo', '#ecdcb8', 'redonda'], scents: ['vainilla', 'canela'],
    top: [['gatito', 0.4, 0.32, 0, 1.3, '#3a2c31'], ['gatito', -0.44, 0.26, 0.2, 1.05, '#f3e6cc'], ['manzanilla', 0.02, -0.55, 0]],
    stickers: [['gato', 0.84, 1.36, -0.12], ['corazon', -0.84, 0.52, 0.15]],
  },
  Biblioteca: {
    jar: 'cuadrado', tint: 'verde', wax: ['lisa', '#3f5b45'], label: ['botica', '#c79f6b', 'almacen'], scents: ['libros', 'sandalo'],
    top: [['canela', -0.42, 0.25, 0.9], ['romero', 0.4, 0.05, 0.3], ['anis', 0.1, 0.56, 0, 0.85]],
    stickers: [['libro', 0.62, 1.52, 0.12]],
  },
  Cumpleaños: {
    jar: 'copon', wax: ['marmolada', '#e59aa4', '#7fb0b5', 'brillitos'], label: ['cinta', '#d9a032', 'redonda'], topText: 'banderin', scents: ['vainilla', 'naranja'],
    top: [['mono', 0.44, 0.28, 0.2, 1.1, '#cf4a3a'], ['estrella', -0.42, 0.34, 0, 0.95, '#f2c14e'], ['corazon', 0.35, -0.44, 0.5, 0.9, '#8c2438'], ['frutilla', 0.02, 0.6, 0, 0.8]],
  },
  'Noche clara': {
    jar: 'boticario', tint: 'azul', wax: ['degrade', '#3f5f94', '#3a2c31', 'brillitos'], label: ['noche', '#2c4a5c', 'carta'], scents: ['jazmin', 'lluvia'],
    top: [['nube', 0.42, 0.28, 0, 1.1, '#f3e6cc'], ['luna', -0.44, 0.22, 0.5, 1.15, '#f3e6cc'], ['aciano', 0.05, -0.55, 0], ['estrella', 0.02, 0.58, 0, 0.7, '#f2c14e']],
    stickers: [['estrella', 0.8, 1.2, 0.15]],
  },
  Laguito: {
    jar: 'recto', tint: 'claro', wax: ['degrade', '#7fb0b5', '#3f5b45'], label: ['ovalo', '#8c9a6a', 'mano'], scents: ['menta', 'lluvia'],
    top: [['nenufar', 0.44, 0.2, 0.4, 1.15, '#8ea66b'], ['sapito', -0.4, 0.34, 0.3, 1.1, '#8ea66b'], ['loto', -0.3, -0.48, 0, 1.1, '#e59aa4'], ['luciernaga', 0.14, 0.6, 2.4, 0.7, '#f3e6cc'], ['nenufar', 0.3, -0.5, 2, 0.8, '#3f5b45']],
  },
  Arrecife: {
    jar: 'estrella', wax: ['marmolada', '#7fb0b5', '#3f5f94', 'brillitos'], label: ['cinta', '#ecdcb8', 'redonda'], scents: ['menta', 'jazmin'],
    top: [['caballito', 0.5, 0.05, 0.1, 1.05, '#f2c14e'], ['estrellaMar', -0.48, 0.18, 0.4, 0.95, '#e8893b'], ['conchita', 0.02, -0.55, 0.3, 0.9, '#f3e6cc'], ['estrellaMar', 0.12, 0.58, 1, 0.65, '#e59aa4']],
  },
  'Ramito de sol': {
    jar: 'bolsita', wax: ['degrade', '#f2c14e', '#e59aa4'], label: ['kraft', '#d9929a', 'carta'], scents: ['naranja', 'jazmin'],
    top: [['sol', 0.44, 0.24, 0, 1.15, '#f2c14e'], ['margarita', -0.45, 0.2, 0.3, 1, '#f3e6cc'], ['manzanilla', 0.02, -0.56, 0], ['petalos', -0.02, 0.58, 1, 0.75]],
  },
} satisfies Record<string, Recipe>

export type PresetId = keyof typeof RECIPES
export const PRESETS = Object.keys(RECIPES) as PresetId[]

/** Arma la vela de una receta, con piezas nuevas que después se pueden mover o sacar. */
export const lookOf = (id: PresetId): Look => {
  const r: Recipe = RECIPES[id]
  const [style, a, b = '#f3e6cc', glitter] = r.wax
  const [design, color, font] = r.label
  return {
    jar: r.jar,
    tint: r.tint ?? 'claro',
    wax: { style, a, b, glitter: glitter !== undefined },
    toppers: r.top.map(([kind, x, z, rot, size = 1, wax]) => ({ id: newId(), kind, x, z, rot, size, color: wax ?? null })),
    stickers: (r.stickers ?? []).map(([kind, angle, y, rot]) => ({ id: newId(), kind, angle, y, rot, size: 1 })),
    label: { design, color, font },
    topText: r.topText ?? 'nada',
    scents: r.scents,
  }
}
