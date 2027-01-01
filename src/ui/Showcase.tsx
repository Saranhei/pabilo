/** La vela ampliada, delante del estante. El 3D lo dibuja la escena; acá van los botones y los datos. */
import { useEffect, useRef, useState } from 'react'
import type { Candle } from '../domain/candle'
import { progress } from '../domain/session'
import { Sheet } from './bits'
import { story } from './dates'

type Props = { candle: Candle; full: boolean; setFull: (f: boolean) => void; onUse: () => void; onDelete: () => void; onClose: () => void }

export const Showcase = ({ candle, full, setFull, onUse, onDelete, onClose }: Props) => {
  const [asking, setAsking] = useState(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const done = candle.session.phase === 'terminada'
  const used = progress(candle.session, candle.plan, Date.now()) > 0.005

  useEffect(() => {
    closeButton.current?.focus({ preventScroll: true })
    // Al cerrar, el foco vuelve a la vela de donde salió.
    return () => {
      const from = document.querySelector<HTMLElement>(`[data-vela="${candle.id}"]`)
      setTimeout(() => from?.focus({ preventScroll: true }))
    }
  }, [candle.id])
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && !asking && onClose()
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [asking, onClose])

  return (
    <section className="vitrina" role="dialog" aria-modal="true" aria-label={candle.purpose}>
      <button ref={closeButton} type="button" className="texto cerrar" onClick={onClose}>Cerrar</button>
      <p>{story(candle, Date.now()).map((l) => <span key={l}>{l}</span>)}</p>
      <div className="acciones">
        {!done && <button type="button" className="principal" onClick={onUse}>{candle.session.phase === 'apagada' ? 'Usar esta vela' : 'Ir al reloj'}</button>}
        {used && <button type="button" className={done ? 'principal' : 'texto'} onClick={() => setFull(!full)}>{full ? (done ? 'Verla vacía' : 'Verla como está') : 'Verla llena'}</button>}
        {done && <button type="button" className="texto" onClick={() => setAsking(true)}>Tirar el frasco</button>}
      </div>
      <Sheet title={`¿Tirar «${candle.purpose}»?`} open={asking} onClose={() => setAsking(false)}>
        <p>Se borra la vela con su logro. No se puede deshacer.</p>
        <div className="acciones">
          <button type="button" className="principal" onClick={onDelete}>Tirar</button>
          <button type="button" className="texto" onClick={() => setAsking(false)}>Dejarla</button>
        </div>
      </Sheet>
    </section>
  )
}
