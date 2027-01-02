/** El taller: todas las decisiones para armar la vela. No guarda nada, solo avisa los cambios. */
import { useState } from 'react'
import {
  BOTANICALS, FONTS, JARS, keysOf, LABEL_COLORS, LABELS, MAX_SCENTS, MOLDS, SCENTS, STICKERS, TINTS, TOP_TEXTS,
  WAX_COLORS, WAX_STYLES, type BotanicalId, type JarId, type MoldId, type ScentId, type StickerId,
} from '../domain/catalog'
import { LIMITS, newCandle, newId, type Candle } from '../domain/candle'
import { lookOf, PRESETS, type Look, type PresetId } from '../domain/presets'
import { burnedMs, duration, pomodorosTotal, totalWithRests } from '../domain/session'
import { JAR_SHAPES } from '../scene/surface'
import { stickerUrl } from '../scene/stickers'
import { candleThumb, jarThumb, scentThumb, topperThumb } from '../scene/thumbs'
import { Choice, Pick, Stepper, Swatches, Thumb } from './bits'
import { usePromise } from './hooks'

const TABS = {
  listas: 'Ya armadas',
  frasco: 'Frasco', cera: 'Cera', moldes: 'Moldecitos', botanica: 'Flores y frutas', etiqueta: 'Etiqueta',
  stickers: 'Stickers', esencia: 'Esencias', proposito: 'Propósito',
} as const
export type TabId = keyof typeof TABS

type Change = (patch: Partial<Candle>) => void
type Props = {
  candle: Candle
  change: Change
  tab: TabId
  setTab: (t: TabId) => void
  select: (id: string | null) => void
  frontAngle: () => number
  needsPurpose: boolean
  isNew: boolean
}

/** Reparte los adornos nuevos en espiral, para que no caigan uno encima del otro. */
const freeSpot = (c: Candle) => {
  for (let i = 0; i < 60; i++) {
    const a = 0.5 + i * 2.4
    const r = 0.5 + (i % 3) * 0.1
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    if (c.toppers.every((t) => Math.hypot(t.x - x, t.z - z) > 0.42 - i * 0.006)) return { x, z }
  }
  return { x: 0.5, z: 0.3 }
}

export const Workshop = ({ candle, change, tab, setTab, select, frontAngle, needsPurpose, isNew }: Props) => {
  const [moldColor, setMoldColor] = useState('#f3e6cc')
  const addTopper = (kind: MoldId | BotanicalId, color: string | null) => {
    if (candle.toppers.length >= LIMITS.toppers) return
    const id = newId()
    change({ toppers: [...candle.toppers, { id, kind, color, ...freeSpot(candle), rot: candle.toppers.length * 1.3, size: 1 }] })
    select(id)
  }
  const addSticker = (kind: StickerId) => {
    if (candle.stickers.length >= LIMITS.stickers) return
    const id = newId()
    const { y, h, arc } = JAR_SHAPES[candle.jar].label
    const n = candle.stickers.length
    const side = n % 2 ? -1 : 1
    change({
      stickers: [...candle.stickers, {
        id, kind, angle: frontAngle() + side * arc * 0.46, y: y + h * (0.38 - ((n >> 1) % 3) * 0.38), rot: side * -0.16, size: 1,
      }],
    })
    select(id)
  }
  // Lo que había antes de probar las ya armadas, para poder volver.
  const [mine, setMine] = useState<Look | null>(null)
  const [chosen, setChosen] = useState<PresetId | null>(null)
  const usePreset = (id: PresetId) => {
    if (!chosen) setMine(pickLook(candle))
    setChosen(id)
    change(lookOf(id))
    select(null)
  }
  const fullTop = candle.toppers.length >= LIMITS.toppers

  return (
    <section className="taller" aria-label="Taller">
      <nav className="pestanas" aria-label="Partes de la vela">
        {keysOf(TABS).filter((t) => isNew || t !== 'listas').map((t) => (
          <button key={t} type="button" aria-current={t === tab ? 'true' : undefined} onClick={(e) => {
            setTab(t)
            e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
          }}>{TABS[t]}</button>
        ))}
      </nav>
      <div className="mesa" key={tab}>
        {tab === 'listas' && <>
          <PurposeField candle={candle} change={change} needsPurpose={needsPurpose} />
          <div className="piezas velas">{PRESETS.map((id) => <PresetPick key={id} id={id} on={chosen === id} onClick={() => usePreset(id)} />)}</div>
          {mine && <button type="button" className="texto volver" onClick={() => { change(mine); setMine(null); setChosen(null) }}>Volver a la que estaba armando</button>}
          <p className="ayuda">
            Dura {duration(candle.plan.totalMin)}, en pomodoros de {duration(candle.plan.focusMin)}.{' '}
            <button type="button" className="enlace" onClick={() => setTab('proposito')}>Cambiar tiempos</button>
          </p>
          <StrictToggle candle={candle} change={change} />
        </>}

        {tab === 'frasco' && <>
          <div className="piezas">{keysOf(JARS).map((j) => <JarPick key={j} id={j} candle={candle} change={change} />)}</div>
          <Swatches2 candle={candle} change={change} />
        </>}

        {tab === 'cera' && <>
          <Swatches label="Color" colors={WAX_COLORS} value={candle.wax.a} onChange={(a) => change({ wax: { ...candle.wax, a } })} />
          <Choice label="Cómo se vierte" options={WAX_STYLES} value={candle.wax.style} onChange={(style) => change({ wax: { ...candle.wax, style } })} />
          {candle.wax.style !== 'lisa' && (
            <Swatches label="Segundo color" colors={WAX_COLORS} value={candle.wax.b} onChange={(b) => change({ wax: { ...candle.wax, b } })} />
          )}
          <label className="tilde">
            <input type="checkbox" checked={candle.wax.glitter} onChange={(e) => change({ wax: { ...candle.wax, glitter: e.target.checked } })} />
            Con brillitos
          </label>
        </>}

        {tab === 'moldes' && <>
          <p className="ayuda">{fullTop ? 'La vela está llena. Sacá algo para poner otra cosa.' : 'Tocá uno para ponerlo sobre la cera y arrastralo donde quieras.'}</p>
          <div className="piezas">{keysOf(MOLDS).map((m) => <TopperPick key={m} id={m} name={MOLDS[m]} color={moldColor} full={fullTop} add={addTopper} />)}</div>
          <Swatches label="Color del molde" colors={WAX_COLORS} value={moldColor} onChange={setMoldColor} />
        </>}

        {tab === 'botanica' && <>
          <p className="ayuda">{fullTop ? 'La vela está llena. Sacá algo para poner otra cosa.' : 'Todo seco, para apoyar sobre la cera.'}</p>
          <div className="piezas">{keysOf(BOTANICALS).map((b) => <TopperPick key={b} id={b} name={BOTANICALS[b]} color={null} full={fullTop} add={addTopper} />)}</div>
        </>}

        {tab === 'etiqueta' && <>
          <Choice label="Modelo" options={LABELS} value={candle.label.design} onChange={(design) => change({ label: { ...candle.label, design } })} />
          <Swatches label="Papel" colors={LABEL_COLORS} value={candle.label.color} onChange={(color) => change({ label: { ...candle.label, color } })} />
          <fieldset className="opciones letras">
            <legend>Letra</legend>
            {keysOf(FONTS).map((f) => (
              <button key={f} type="button" aria-pressed={f === candle.label.font} style={{ fontFamily: `"${FONTS[f].family}"`, fontWeight: FONTS[f].weight }} onClick={() => change({ label: { ...candle.label, font: f } })}>{FONTS[f].name}</button>
            ))}
          </fieldset>
          <Choice label="El propósito arriba de la vela" options={TOP_TEXTS} value={candle.topText} onChange={(topText) => change({ topText })} />
        </>}

        {tab === 'stickers' && <>
          <p className="ayuda">{candle.stickers.length >= LIMITS.stickers ? 'No entran más stickers en este frasco.' : 'Se pegan en el lado del frasco que estás mirando.'}</p>
          <div className="piezas">
            {keysOf(STICKERS).map((s) => (
              <Pick key={s} name={STICKERS[s]} toggle={false} disabled={candle.stickers.length >= LIMITS.stickers} onClick={() => addSticker(s)}><img src={stickerUrl(s)} alt="" draggable={false} /></Pick>
            ))}
          </div>
        </>}

        {tab === 'esencia' && <>
          <p className="ayuda">Hasta {MAX_SCENTS}. Van en la etiqueta y tiñen el aroma que sube cuando la encendés.</p>
          <div className="piezas">{keysOf(SCENTS).map((s) => <ScentPick key={s} id={s} candle={candle} change={change} />)}</div>
        </>}

        {tab === 'proposito' && <PurposeTab candle={candle} change={change} needsPurpose={needsPurpose} />}
      </div>
    </section>
  )
}

const JarPick = ({ id, candle, change }: { id: JarId; candle: Candle; change: Change }) => {
  const src = usePromise(() => jarThumb(id, candle.tint), `${id}${candle.tint}`)
  return <Pick name={JARS[id]} on={candle.jar === id} onClick={() => change({ jar: id })}><Thumb src={src} /></Pick>
}

const Swatches2 = ({ candle, change }: { candle: Candle; change: Change }) => {
  const solid = JAR_SHAPES[candle.jar].kind !== 'vidrio'
  return (
    <fieldset className="colores con-nombre">
      <legend>{solid ? 'Esmalte' : 'Vidrio'}</legend>
      {keysOf(TINTS).map((t) => (
        <button key={t} type="button" aria-pressed={t === candle.tint} onClick={() => change({ tint: t })}>
          <i style={{ backgroundColor: solid ? TINTS[t].solid : TINTS[t].glass }} />
          {solid && t === 'claro' ? 'Crudo' : TINTS[t].name}
        </button>
      ))}
    </fieldset>
  )
}

type TopperPickProps = { id: MoldId | BotanicalId; name: string; color: string | null; full: boolean; add: (k: MoldId | BotanicalId, c: string | null) => void }
const TopperPick = ({ id, name, color, full, add }: TopperPickProps) => {
  const src = usePromise(() => topperThumb(id, color), `${id}${color}`)
  return <Pick name={name} toggle={false} disabled={full} onClick={() => add(id, color)}><Thumb src={src} /></Pick>
}

const ScentPick = ({ id, candle, change }: { id: ScentId; candle: Candle; change: Change }) => {
  const src = usePromise(() => scentThumb(id), id)
  const on = candle.scents.includes(id)
  const toggle = () => change({ scents: on ? candle.scents.filter((s) => s !== id) : [...candle.scents, id] })
  return <Pick name={SCENTS[id].name} on={on} disabled={!on && candle.scents.length >= MAX_SCENTS} onClick={toggle}><Thumb src={src} /></Pick>
}

const pickLook = ({ jar, tint, wax, toppers, stickers, label, topText, scents }: Candle): Look =>
  ({ jar, tint, wax, toppers, stickers, label, topText, scents })

/** La muestra lleva su nombre en la etiqueta; al elegirla, ahí va el propósito. */
const SAMPLES = new Map(PRESETS.map((id) => [id, { ...newCandle(0), id: `muestra-${PRESETS.indexOf(id)}`, purpose: id, ...lookOf(id) }]))

const PresetPick = ({ id, on, onClick }: { id: PresetId; on: boolean; onClick: () => void }) => {
  const src = usePromise(() => candleThumb(SAMPLES.get(id)!), id)
  return <Pick name={id} on={on} onClick={onClick}><Thumb src={src} /></Pick>
}

const PurposeField = ({ candle, change, needsPurpose }: { candle: Candle; change: Change; needsPurpose: boolean }) => (
  <>
      <label className="campo">
        ¿Para qué es esta vela?
        <input
          type="text" value={candle.purpose} maxLength={LIMITS.purpose} placeholder="Estudiar japonés" enterKeyHint="done"
          aria-invalid={needsPurpose} aria-describedby={needsPurpose ? 'falta' : undefined}
          onChange={(e) => change({ purpose: e.target.value })}
        />
      </label>
      {needsPurpose && <p id="falta" className="falta" role="alert">Escribí un propósito para poder encenderla.</p>}
  </>
)

const StrictToggle = ({ candle, change }: { candle: Candle; change: Change }) => (
  <div>
    <label className="tilde">
      <input type="checkbox" checked={candle.plan.strict} onChange={(e) => change({ plan: { ...candle.plan, strict: e.target.checked } })} />
      Modo compromiso
    </label>
    <p className="ayuda">Si salís de la ventana o de la app, la vela se apaga. Tenés 5 segundos para volver, y lo que ya ardió no se pierde.</p>
  </div>
)

const TIMES = [25, 50, 100, 200, 300]

const PurposeTab = ({ candle, change, needsPurpose }: { candle: Candle; change: Change; needsPurpose: boolean }) => {
  const { plan, session } = candle
  const set = (patch: Partial<Candle['plan']>) => change({ plan: { ...plan, ...patch } })
  // Una vela empezada no puede durar menos de lo que ya ardió.
  const minTotal = Math.max(LIMITS.total[0], Math.ceil(burnedMs(session, plan, Date.now()) / 60_000) + 1)
  const pomodoros = pomodorosTotal(session, plan)
  return (
    <>
      <PurposeField candle={candle} change={change} needsPurpose={needsPurpose} />
      <Stepper label="Tiempo total" value={plan.totalMin} step={plan.totalMin >= 300 ? 30 : plan.totalMin >= 60 ? 10 : 5} min={minTotal} max={LIMITS.total[1]} show={duration} onChange={(totalMin) => set({ totalMin })} />
      <div className="atajos">
        {TIMES.filter((m) => m >= minTotal).map((m) => <button key={m} type="button" className="texto" aria-pressed={m === plan.totalMin} onClick={() => set({ totalMin: m })}>{duration(m)}</button>)}
      </div>
      <p className="ayuda">{pomodoros === 1 ? 'Es un solo pomodoro.' : `Son ${pomodoros} pomodoros. Con los descansos, ${duration(totalWithRests(plan))} de punta a punta.`}</p>
      <Stepper label="Cada pomodoro" value={plan.focusMin} step={5} min={LIMITS.focus[0]} max={LIMITS.focus[1]} show={duration} onChange={(focusMin) => set({ focusMin })} />
      <Stepper label="Descanso" value={plan.restMin} step={1} min={LIMITS.rest[0]} max={LIMITS.rest[1]} show={duration} onChange={(restMin) => set({ restMin })} />
      <label className="tilde">
        <input type="checkbox" checked={plan.longEvery > 0} onChange={(e) => set({ longEvery: e.target.checked ? 4 : 0 })} />
        Sumar un descanso largo cada tanto
      </label>
      {plan.longEvery > 0 && <>
        <Stepper label="Descanso largo" value={plan.longRestMin} step={5} min={LIMITS.longRest[0]} max={LIMITS.longRest[1]} show={duration} onChange={(longRestMin) => set({ longRestMin })} />
        <Stepper label="Toca cada" value={plan.longEvery} step={1} min={LIMITS.longEvery[0]} max={LIMITS.longEvery[1]} show={(n) => `${n} pomodoros`} onChange={(longEvery) => set({ longEvery })} />
      </>}
      <p className="ayuda">Cuando termina un pomodoro la mecha se apaga sola, y no vuelve a prender hasta que pase el descanso.</p>
      <StrictToggle candle={candle} change={change} />
    </>
  )
}
