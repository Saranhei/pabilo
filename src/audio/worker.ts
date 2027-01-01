/** Calcula las pistas en un hilo aparte, para que la pantalla no se trabe. */
import type { TrackId } from '../data/store'
import { renderTrack } from './synth'

// tsconfig usa los tipos de la página, así que se describe lo poquito que hace falta del hilo.
const thread = self as unknown as { onmessage: (e: MessageEvent<TrackId>) => void; postMessage: (m: unknown, t: Transferable[]) => void }

thread.onmessage = ({ data: id }) => {
  const sound = renderTrack(id)
  thread.postMessage({ id, sound }, sound.map((ch) => ch.buffer))
}
