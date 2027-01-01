/** El estante: arriba las velas a medio usar, abajo los frascos vacíos con su logro. */
import type { Candle } from '../domain/candle'
import { burnedMs, duration, progress } from '../domain/session'
import { candleThumb } from '../scene/thumbs'
import { Thumb } from './bits'
import { usePromise } from './hooks'

type Props = { candles: Candle[]; onOpen: (id: string) => void; onNew: () => void }

const short = (t: number) => new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: '2-digit' }).format(t)

const Item = ({ candle, onOpen }: { candle: Candle; onOpen: (id: string) => void }) => {
  const { session: s, plan } = candle
  const p = progress(s, plan, Date.now())
  const src = usePromise(() => candleThumb(candle), `${candle.id}${Math.round(p * 40)}`)
  const left = Math.ceil(plan.totalMin - burnedMs(s, plan, Date.now()) / 60_000)
  const note = s.phase === 'terminada' ? `Cumplida el ${short(s.doneAt!)}` : s.phase === 'encendida' ? 'Encendida ahora' : `Quedan ${duration(left)}`
  return (
    <li>
      <button type="button" onClick={() => onOpen(candle.id)}>
        <Thumb src={src} />
        <span className="nombre">{candle.purpose}</span>
        <span className="nota">{note}</span>
      </button>
    </li>
  )
}

export const Shelf = ({ candles, onOpen, onNew }: Props) => {
  const done = candles.filter((c) => c.session.phase === 'terminada').sort((a, b) => b.session.doneAt! - a.session.doneAt!)
  const going = candles.filter((c) => c.session.phase !== 'terminada')
  const minutes = candles.reduce((m, c) => m + burnedMs(c.session, c.plan, Date.now()) / 60_000, 0)
  return (
    <section className="estante" aria-label="Estante">
      <header>
        <h1>Mi estante</h1>
        <p>{minutes >= 1 ? `Llevás ${duration(minutes)} de concentración${done.length > 0 ? ` y ${done.length === 1 ? 'un frasco vacío' : `${done.length} frascos vacíos`}` : ''}.` : 'Acá se van guardando tus velas.'}</p>
        <button type="button" className="principal" onClick={onNew}>Armar una vela</button>
      </header>
      {going.length > 0 && <>
        <h2>Les queda cera</h2>
        <ul className="tablas">{going.map((c) => <Item key={c.id} candle={c} onOpen={onOpen} />)}</ul>
      </>}
      <h2>Frascos vacíos</h2>
      <ul className="tablas">
        {done.map((c) => <Item key={c.id} candle={c} onOpen={onOpen} />)}
        {done.length === 0 && <li className="vacio">Cuando gastes una vela entera, el frasco queda acá con su sello.</li>}
      </ul>
    </section>
  )
}
