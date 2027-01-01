/** Piezas chicas de la interfaz que se repiten. */
import { useEffect, useRef, type ReactNode } from 'react'

export const Thumb = ({ src }: { src: string | null }) =>
  src ? <img src={src} alt="" draggable={false} /> : <span className="foto-vacia" />

type PickProps = { name: string; on?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; toggle?: boolean }
export const Pick = ({ name, on, onClick, children, disabled, toggle = true }: PickProps) => (
  <button type="button" className="pieza" aria-pressed={toggle ? !!on : undefined} onClick={onClick} disabled={disabled}>
    {children}
    <span>{name}</span>
  </button>
)

export const Swatches = ({ label, colors, value, onChange }: { label: string; colors: string[]; value: string; onChange: (c: string) => void }) => (
  <fieldset className="colores">
    <legend>{label}</legend>
    {colors.map((c) => (
      <button key={c} type="button" className="color" style={{ backgroundColor: c }} aria-pressed={c === value} aria-label={`Color ${c}`} onClick={() => onChange(c)} />
    ))}
    <label className="color color-propio" style={{ backgroundColor: colors.includes(value) ? undefined : value }} data-on={!colors.includes(value)}>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: elegir otro color`} />
    </label>
  </fieldset>
)

export const Choice = <T extends string>({ label, options, value, onChange }: { label: string; options: Record<T, string>; value: T; onChange: (v: T) => void }) => (
  <fieldset className="opciones">
    <legend>{label}</legend>
    {(Object.keys(options) as T[]).map((k) => (
      <button key={k} type="button" aria-pressed={k === value} onClick={() => onChange(k)}>{options[k]}</button>
    ))}
  </fieldset>
)

type StepperProps = { label: string; value: number; step: number; min: number; max: number; show: (n: number) => string; onChange: (n: number) => void }
export const Stepper = ({ label, value, step, min, max, show, onChange }: StepperProps) => {
  // Salta al múltiplo que sigue, así de 52 pasa a 55 y no a 57.
  const up = Math.min(max, Math.floor(value / step) * step + step)
  const down = Math.max(min, Math.ceil(value / step) * step - step)
  return (
    <div className="contador" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" onClick={() => onChange(down)} disabled={value <= min} aria-label={`Menos, ${label}`}>−</button>
      <output>{show(value)}</output>
      <button type="button" onClick={() => onChange(up)} disabled={value >= max} aria-label={`Más, ${label}`}>+</button>
    </div>
  )
}

export const Sheet = ({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="hoja" aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="hoja-adentro">
        <header>
          <h2>{title}</h2>
          <button type="button" className="texto" onClick={onClose}>Cerrar</button>
        </header>
        {open && children}
      </div>
    </dialog>
  )
}

/** Fósforos: uno por pomodoro. Los hechos están quemados, el actual está encendido. */
export const Matches = ({ total, done, burning }: { total: number; done: number; burning: boolean }) => {
  const MAX = 12
  const from = total > MAX ? Math.min(total - MAX, Math.max(0, done - 5)) : 0
  const shown = Math.min(total, MAX)
  return (
    <div className="fosforos" role="img" aria-label={`${done} de ${total} pomodoros hechos`}>
      {Array.from({ length: shown }, (_, k) => {
        const i = from + k
        const state = i < done ? 'quemado' : i === done && burning ? 'encendido' : 'nuevo'
        return (
          <svg key={i} viewBox="0 0 20 64" className={state} aria-hidden="true">
            {state === 'quemado'
              ? <><path d="M9 62l1-30" className="palito" /><path d="M10 34q-1-9 4-15" className="carbon" /><circle cx="14.5" cy="17" r="3" className="cabeza" /></>
              : <><path d="M10 62V22" className="palito" /><ellipse cx="10" cy="19" rx="4" ry="5.5" className="cabeza" /></>}
            {state === 'encendido' && <path className="fuego" d="M10 1q9 10 5 18-5 7-10 0-3-7 5-18z" />}
          </svg>
        )
      })}
      <span>{done} de {total}</span>
    </div>
  )
}

// En el celular, los botones de arriba se achican a un dibujo; el nombre queda para lectores de pantalla.
export const NoteIcon = () => (
  <svg className="dibujo" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18.5V5.2L20 3v12.6M9 9l11-2.3" /><ellipse cx="6.2" cy="18.6" rx="3" ry="2.3" /><ellipse cx="17.2" cy="15.8" rx="3" ry="2.3" /></svg>
)
export const DialIcon = () => (
  <svg className="dibujo" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h9M17.5 7H21M3 17h3.5M12 17h9" /><circle cx="14.8" cy="7" r="2.7" /><circle cx="9.2" cy="17" r="2.7" /></svg>
)

/** Contorno de nube: arcos de distinto tamaño alrededor de un óvalo. Es un solo trazo, así la transparencia queda pareja. */
const CLOUD = (() => {
  const stops = [0, 0.42, 0.95, 1.5, 2.02, 2.5, 2.9, 3.36, 3.84, 4.34, 4.9, 5.42, 5.88]
  const at = (a: number) => [100 + Math.cos(a) * 82, 50 + Math.sin(a) * 36]
  const [x0, y0] = at(stops[0])
  return stops.reduce((d, a, i) => {
    const [x1, y1] = at(a)
    const [x2, y2] = at(stops[(i + 1) % stops.length])
    const r = Math.hypot(x2 - x1, y2 - y1) * 0.56
    return `${d}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
  }, `M${x0.toFixed(1)} ${y0.toFixed(1)}`) + 'Z'
})()

/** Nubecita de pensamiento. */
export const Bubble = ({ lines }: { lines: string[] }) => (
  <span className="globo" aria-hidden="true">
    <svg viewBox="0 0 200 100" preserveAspectRatio="none"><path d={CLOUD} /></svg>
    {lines.map((l, i) => <span key={i}>{l}</span>)}
    <i /><i /><i />
  </span>
)
