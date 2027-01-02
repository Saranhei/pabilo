/** Todo lo que se puede elegir al armar una vela. Para sumar una opción, empezá por acá. */

export const JARS = {
  recto: 'Vaso recto',
  boticario: 'Boticario',
  mermelada: 'Mermelada',
  cuadrado: 'Cuadrado',
  octogonal: 'Octogonal',
  estriado: 'Estriado',
  copon: 'Copón',
  estrella: 'Estrella',
  bolsita: 'Bolsita de flor',
  taza: 'Taza',
  lata: 'Lata',
} as const
export type JarId = keyof typeof JARS

/** `glass` es el tono para frascos de vidrio; `solid`, el esmalte de la taza o la pintura de la lata. */
export const TINTS = {
  claro: { name: 'Transparente', glass: '#dfeae6', solid: '#e9dcc3' },
  ambar: { name: 'Ámbar', glass: '#a8540f', solid: '#b5702a' },
  verde: { name: 'Verde botella', glass: '#2f6b4b', solid: '#476350' },
  azul: { name: 'Azul', glass: '#2f5f9c', solid: '#34527a' },
  rosa: { name: 'Rosa', glass: '#d77f8c', solid: '#c98088' },
  humo: { name: 'Humo', glass: '#4d4650', solid: '#3c373c' },
} as const
export type TintId = keyof typeof TINTS

export const WAX_STYLES = {
  lisa: 'Lisa',
  degrade: 'Degradé',
  capas: 'En capas',
  marmolada: 'Marmolada',
} as const
export type WaxStyle = keyof typeof WAX_STYLES

export const WAX_COLORS = [
  '#f3e6cc', '#f2c14e', '#e8893b', '#cf4a3a', '#8c2438', '#e59aa4',
  '#c9a0d0', '#6d4b8d', '#3f5f94', '#7fb0b5', '#8ea66b', '#3f5b45',
  '#6b4431', '#3a2c31',
]

export const MOLDS = {
  corazon: 'Corazón',
  estrella: 'Estrella',
  luna: 'Luna',
  rosa: 'Rosa',
  margarita: 'Margarita',
  osito: 'Osito',
  gatito: 'Gatito',
  conchita: 'Conchita',
  mono: 'Moño',
  hongo: 'Hongo',
  mariposa: 'Mariposa',
  nube: 'Nube',
  sol: 'Solcito',
  loto: 'Loto',
  nenufar: 'Nenúfar',
  sapito: 'Sapito',
  luciernaga: 'Bichito de luz',
  estrellaMar: 'Estrella de mar',
  caballito: 'Caballito de mar',
} as const
export type MoldId = keyof typeof MOLDS

export const BOTANICALS = {
  lavanda: 'Lavanda',
  rosaSeca: 'Rosa seca',
  manzanilla: 'Manzanilla',
  aciano: 'Aciano',
  petalos: 'Pétalos',
  eucalipto: 'Eucalipto',
  romero: 'Romero',
  naranja: 'Naranja',
  limon: 'Limón',
  frutilla: 'Frutilla',
  canela: 'Canela',
  anis: 'Anís estrellado',
  cafe: 'Granos de café',
  pimienta: 'Pimienta rosa',
} as const
export type BotanicalId = keyof typeof BOTANICALS

export const SCENTS = {
  lavanda: { name: 'Lavanda', color: '#9a7fc4' },
  vainilla: { name: 'Vainilla', color: '#f0d9a0' },
  rosas: { name: 'Rosas', color: '#dc7a8c' },
  jazmin: { name: 'Jazmín', color: '#f2f0dc' },
  naranja: { name: 'Naranja', color: '#ee9438' },
  canela: { name: 'Canela', color: '#a9562c' },
  eucalipto: { name: 'Eucalipto', color: '#8fb3a0' },
  menta: { name: 'Menta', color: '#7fcfa8' },
  sandalo: { name: 'Sándalo', color: '#b98a5c' },
  cafe: { name: 'Café', color: '#6f4630' },
  lluvia: { name: 'Tierra mojada', color: '#7d8f8c' },
  libros: { name: 'Libros viejos', color: '#c7a878' },
} as const
export type ScentId = keyof typeof SCENTS
export const MAX_SCENTS = 3

export const LABELS = {
  ninguna: 'Sin etiqueta',
  kraft: 'Papel rasgado',
  botica: 'Botica',
  fosforo: 'Caja de fósforos',
  noche: 'Noche',
  ovalo: 'Óvalo con ramas',
  cinta: 'Cinta',
} as const
export type LabelId = keyof typeof LABELS

export const LABEL_COLORS = [
  '#c79f6b', '#ecdcb8', '#d9a032', '#c44a35', '#7c2338', '#d9929a',
  '#2c4a5c', '#33523f', '#8c9a6a', '#4b3550',
]

export const FONTS = {
  imprenta: { name: 'Imprenta', family: 'Averia Serif Libre', weight: 700 },
  mano: { name: 'A mano', family: 'Mansalva', weight: 400 },
  carta: { name: 'Carta', family: 'Homemade Apple', weight: 400 },
  almacen: { name: 'Almacén', family: 'Rye', weight: 400 },
  redonda: { name: 'Redonda', family: 'Gorditas', weight: 400 },
} as const
export type FontId = keyof typeof FONTS

export const STICKERS = {
  sol: 'Sol', luna: 'Luna', estrella: 'Estrella', corazon: 'Corazón',
  cerezas: 'Cerezas', hongo: 'Hongo', gato: 'Gato', planta: 'Planta',
  libro: 'Libro', taza: 'Taza', ojo: 'Ojo', rayo: 'Rayo',
  mono: 'Moño', flor: 'Flor', lapiz: 'Lápiz', limon: 'Limón',
} as const
export type StickerId = keyof typeof STICKERS

export const TOP_TEXTS = {
  nada: 'Nada arriba',
  banderin: 'Banderín',
  grabado: 'Grabado en la cera',
} as const
export type TopText = keyof typeof TOP_TEXTS

export const keysOf = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]
