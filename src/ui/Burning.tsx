/** La vela en uso: el reloj, los fósforos, las frases y el botón de encender. */
import { useState } from 'react'
import type { Candle } from '../domain/candle'
import { focusPhrase, restPhrase, seedOf } from '../domain/phrases'
import { burnedMs, clock, currentPomodoroMs, duration, pomodoroElapsed, pomodorosTotal, remainingMs, totalMs } from '../domain/session'
import type { Settings } from '../data/store'
import { Matches, Sheet } from './bits'
import { longDate } from './dates'
import { useNow } from './hooks'

type Props = {
  candle: Candle
  settings: Settings
  onLight: () => void
  onSnuff: () => void
  onShorten: () => void
  onEdit: () => void
  onDelete: () => void
  onShelf: () => void
  onNew: () => void
}

const phraseFor = (c: Candle, settings: Settings, now: number) => {
  const { session: s, plan } = c
  const seed = seedOf(c.id)
  const left = remainingMs(s, plan, now)
  if (s.phase === 'terminada') return 'La gastaste toda. Lo hiciste.'
  if (s.phase === 'descanso') {
    return restPhrase(seed + s.pomodoros, Math.floor((s.restEndsAt! - now) / 60_000))
  }
  if (s.phase === 'encendida') {
    if (!settings.phrases) return ''
    const turn = Math.floor(pomodoroElapsed(s, plan, now) / (settings.phraseEveryMin * 60_000))
    return focusPhrase(seed + s.pomodoros * 5, turn, c.purpose, left)
  }
  if (s.abandoned) return 'Te fuiste y se apagó. No pasa nada: volvé a empezar desde acá.'
  if (s.partialMs > 0) return 'La mecha te espera. Seguí cuando puedas.'
  return s.pomodoros > 0 ? 'Ya descansaste. ¿Encendemos de nuevo?' : 'Cuando quieras, encendela.'
}

const hour = (t: number) => new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }).format(t)

export const Burning = ({ candle, settings, onLight, onSnuff, onShorten, onEdit, onDelete, onShelf, onNew }: Props) => {
  const now = useNow(250)
  const [asking, setAsking] = useState(false)
  const { session: s, plan } = candle
  const phrase = phraseFor(candle, settings, now)
  const total = pomodorosTotal(s, plan)
  const left = totalMs(plan) - burnedMs(s, plan, now)

  return (
    <section className="encendida" data-phase={s.phase} aria-label={candle.purpose}>
      <p className="frase" key={phrase} aria-live="polite">{phrase}</p>
      <div className="tablero">
        <h1>{candle.purpose}</h1>
        {s.phase === 'terminada' ? (
          <>
            <p className="logro">{duration(plan.totalMin)} de concentración en {s.pomodoros === 1 ? 'un pomodoro' : `${s.pomodoros} pomodoros`}. Terminada el {longDate(s.doneAt!)}.</p>
            <div className="acciones">
              <button type="button" className="principal" onClick={onShelf}>Ver el estante</button>
              <button type="button" className="texto" onClick={onNew}>Armar otra vela</button>
              <button type="button" className="texto" onClick={() => setAsking(true)}>Tirar el frasco</button>
            </div>
          </>
        ) : (
          <>
            <p className="reloj" role="timer" aria-label={s.phase === 'descanso' ? 'Falta de descanso' : 'Falta del pomodoro'}>{clock(remainingMs(s, plan, now))}</p>
            <Matches total={total} done={s.pomodoros} burning={s.phase === 'encendida'} />
            <p className="estado">
              {s.phase === 'descanso'
                ? `${s.longRest ? `Descanso largo, de ${duration(plan.longRestMin)}.` : 'Toca descansar.'} Podés volver a encenderla a las ${hour(s.restEndsAt!)}.`
                : `Le ${Math.ceil(left / 60_000) === 1 ? 'queda' : 'quedan'} ${duration(Math.ceil(left / 60_000))} de cera.`}
              {plan.strict && s.phase !== 'descanso' && ' Modo compromiso: si salís, se apaga.'}
            </p>
            <div className="acciones">
              {s.phase === 'encendida'
                ? <button type="button" className="principal" onClick={onSnuff}>Apagar un rato</button>
                : <button type="button" className="principal" onClick={onLight} disabled={s.phase === 'descanso' || currentPomodoroMs(s, plan) === 0}>{s.partialMs > 0 ? 'Volver a encender' : 'Encender'}</button>}
              {s.phase === 'descanso' && s.longRest && <button type="button" className="texto" onClick={onShorten}>Que sea de {duration(plan.restMin)}</button>}
              {s.phase === 'apagada' && <button type="button" className="texto" onClick={onEdit}>Retocar</button>}
              {s.phase === 'apagada' && <button type="button" className="texto" onClick={() => setAsking(true)}>Tirar</button>}
            </div>
          </>
        )}
      </div>
      <Sheet title={`¿Tirar «${candle.purpose}»?`} open={asking} onClose={() => setAsking(false)}>
        <p>Se borra la vela con su tiempo. No se puede deshacer.</p>
        <div className="acciones">
          <button type="button" className="principal" onClick={onDelete}>Tirar</button>
          <button type="button" className="texto" onClick={() => setAsking(false)}>Dejarla</button>
        </div>
      </Sheet>
    </section>
  )
}
