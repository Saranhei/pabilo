/** Frases propias, escritas para esta app. `{p}` se reemplaza por el propósito de la vela. */

const FOCUS = [
  'Una sola cosa a la vez. Esta.',
  'No hace falta que salga perfecto. Hace falta que siga.',
  'Un renglón, una cuenta, un paso. Después, otro.',
  'Seguí por el pedacito que tenés adelante.',
  'Si te fuiste con la cabeza, volvé. Nadie te reta.',
  'Estás acá, con «{p}». Alcanza.',
  'Diez minutos con ganas valen más que dos horas a medias.',
  'El celu puede esperar. La mecha, no.',
  'Despacio también es avanzar.',
  'Hacelo feo primero. Después se arregla.',
  'Cada gota de cera es tiempo que fue tuyo.',
  '¿Cuál es el próximo paso chiquito? Ese.',
  'Aflojá los hombros y seguí.',
  'Lo difícil era sentarse. Eso ya está.',
  '«{p}» está un poco más cerca que recién.',
  'No le debés apuro a nadie.',
  'Si te trabaste, escribí la duda y seguí por otro lado.',
  'Hoy te elegiste un rato. Cuidalo.',
  'Una llama chica ilumina una habitación entera.',
  'Cerrá una pestaña. Una. Listo, seguí.',
  'Vas bien. En serio.',
  'Tu yo de la noche te va a agradecer esto.',
  'No esperes las ganas: suelen llegar después de arrancar.',
  'Con esto que hacés ahora, mañana arrancás con ventaja.',
  'Respirá hondo una vez. Ahora sí.',
  'Ya hiciste cosas más difíciles que esta.',
]

const ALMOST = [
  'Queda poquito. Terminá la idea que tenés en la mano.',
  'Última parte de la mecha: cerrá lo que puedas.',
  'Ya casi. Después viene el descanso.',
]

const REST = [
  'Levantate y estirá las piernas.',
  'Tomate un vaso de agua.',
  'Mirá algo que esté lejos, por la ventana si podés.',
  'Hacete un té o unos mates.',
  'Girá el cuello despacio, para un lado y para el otro.',
  'Salí un minuto a tomar aire.',
  'Poné un tema que te guste y no hagas nada más.',
  'Cerrá los ojos un ratito.',
]

const pick = (list: string[], n: number) => list[((n % list.length) + list.length) % list.length]
const fill = (phrase: string, purpose: string) => phrase.replace('{p}', purpose || 'esto')

/** Cada vela arranca en un punto distinto de la lista y la recorre entera antes de repetir. */
export const seedOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)

export const focusPhrase = (seed: number, turn: number, purpose: string, remainingMs: number) =>
  // 7 no comparte divisores con 26, así que el salto pasa por todas las frases.
  fill(remainingMs < 120_000 ? pick(ALMOST, seed + turn) : pick(FOCUS, seed + turn * 7), purpose)

export const restPhrase = (seed: number, turn: number) => pick(REST, seed + turn * 3)
export const PHRASE_COUNTS = { focus: FOCUS.length, rest: REST.length }
