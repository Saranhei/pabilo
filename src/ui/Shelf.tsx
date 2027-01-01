/** El estante: arriba las velas a medio usar, abajo los frascos vacíos con su logro. */
import type { Candle } from '../domain/candle'
import { burnedMs, duration, progress } from '../domain/session'
import { candleThumb } from '../scene/thumbs'
import { Bubble, Thumb } from './bits'
import { story } from './dates'
import { usePromise } from './hooks'

type Props = { candles: Candle[]; covered: boolean; onOpen: (id: string) => void; onNew: () => void; onSalita: () => void }

/** La vela ya dice para qué es. Lo demás aparece en el globito, al pasar el mouse. */
const Item = ({ candle, onOpen }: { candle: Candle; onOpen: (id: string) => void }) => {
  const p = progress(candle.session, candle.plan, Date.now())
  const src = usePromise(() => candleThumb(candle), `${candle.id}${Math.round(p * 40)}`)
  const lines = story(candle, Date.now())
  return (
    <li>
      <button type="button" data-vela={candle.id} aria-label={`${candle.purpose}. ${lines.join('. ')}`} onClick={() => onOpen(candle.id)}>
        <Thumb src={src} />
      </button>
      <Bubble lines={candle.label.design === 'ninguna' ? [candle.purpose, ...lines] : lines} />
    </li>
  )
}

export const Shelf = ({ candles, covered, onOpen, onNew, onSalita }: Props) => {
  const done = candles.filter((c) => c.session.phase === 'terminada').sort((a, b) => b.session.doneAt! - a.session.doneAt!)
  const going = candles.filter((c) => c.session.phase !== 'terminada')
  const minutes = candles.reduce((m, c) => m + burnedMs(c.session, c.plan, Date.now()) / 60_000, 0)
  return (
    <section className="estante" aria-label="Estante" inert={covered}>
      <header>
        <h1>Mi estante</h1>
        <p>{minutes >= 1 ? `Llevás ${duration(minutes)} de concentración${done.length > 0 ? ` y ${done.length === 1 ? 'un frasco vacío' : `${done.length} frascos vacíos`}` : ''}.` : 'Acá se van guardando tus velas.'}</p>
        <button type="button" className="principal" onClick={onNew}>Armar una vela</button>
      </header>
      {going.length > 0 && <>
        <h2>Les queda cera</h2>
        <ul className="tablas">{going.map((c) => <Item key={c.id} candle={c} onOpen={onOpen} />)}</ul>
      </>}
      <div className="titulo">
        <h2>Frascos vacíos</h2>
        {done.length > 0 && <button type="button" className="texto" onClick={onSalita}>Encenderlas en la salita</button>}
      </div>
      <ul className="tablas">
        {done.map((c) => <Item key={c.id} candle={c} onOpen={onOpen} />)}
        {done.length === 0 && <li className="vacio">Cuando gastes una vela entera, el frasco queda acá con su sello.</li>}
      </ul>
    </section>
  )
}
