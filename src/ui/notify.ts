import { chime } from '../audio/player'
import { getState } from '../data/store'
import type { Candle } from '../domain/candle'
import type { SessionEvent } from '../domain/session'

const TEXT: Record<SessionEvent, (c: Candle) => [string, string]> = {
  pomodoro: (c) => ['Se apagó la mecha', `Descansá un rato. «${c.purpose}» te espera.`],
  descansoListo: (c) => ['Ya podés encenderla', `Terminó el descanso de «${c.purpose}».`],
  abandonada: (c) => ['Se apagó tu vela', `Saliste de «${c.purpose}». Lo que ya ardió queda guardado.`],
  terminada: (c) => ['Gastaste toda la vela', `«${c.purpose}» ya está en tu estante.`],
}

export const announce = (candle: Candle, event: SessionEvent) => {
  const { settings } = getState()
  // Si se apagó porque saliste no hay campanita: esa es para lo que se cumple.
  if (settings.chime && event !== 'abandonada') chime(event === 'pomodoro' ? 'fin' : event === 'descansoListo' ? 'listo' : 'logro')
  if (!settings.notify || document.visibilityState === 'visible') return
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const [title, body] = TEXT[event](candle)
  void navigator.serviceWorker?.ready.then((r) => r.showNotification(title, { body, icon: 'icono-192.png', tag: 'pabilo' }))
}
