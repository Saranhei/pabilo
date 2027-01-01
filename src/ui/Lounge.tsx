/** La salita: un rato con tus velas terminadas, todas encendidas. No corre ningún reloj. */
import type { Candle } from '../domain/candle'
import { Bubble } from './bits'
import { story } from './dates'

type Props = { done: Candle[]; shown: Candle[]; pointed: { id: string; x: number; y: number } | null; onMore: () => void; onShelf: () => void }

export const Lounge = ({ done, shown, pointed, onMore, onShelf }: Props) => {
  const candle = pointed && shown.find((c) => c.id === pointed.id)
  return (
    <section className="salita" aria-label="La salita">
      {candle && (
        <div className="globo-suelto" style={{ left: `clamp(9.4rem, ${pointed.x}px, calc(100vw - 9.4rem))`, top: `max(8.5rem, ${pointed.y}px)` }}>
          <Bubble lines={candle.label.design === 'ninguna' ? [candle.purpose, ...story(candle, 0)] : story(candle, 0)} />
        </div>
      )}
      <div>
        {done.length === 0
          ? <p>Todavía no hay velas acá. Cuando termines una, la vas a poder encender en esta mesita.</p>
          : <p>Acá no se mide nada. Quedate un rato.</p>}
        <div className="acciones">
          <button type="button" className="texto" onClick={onShelf}>Volver al estante</button>
          {done.length > shown.length && <button type="button" className="texto" onClick={onMore}>Traer otras velas</button>}
        </div>
      </div>
      {/* Lo mismo que se ve en la mesa, para quien usa lector de pantalla. */}
      <ul className="solo-lector">{shown.map((c) => <li key={c.id}>{c.purpose}. {story(c, 0).join('. ')}</li>)}</ul>
    </section>
  )
}
