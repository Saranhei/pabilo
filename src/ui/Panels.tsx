/** Hojas que se abren por encima: sonidos y ajustes. */
import { useState } from 'react'
import { AMBIENCE, MUSIC, TRACK_NAMES } from '../audio/player'
import { actions, getState, parseState, type Settings, type TrackId } from '../data/store'
import { Stepper } from './bits'

const Track = ({ id, settings }: { id: TrackId; settings: Settings }) => {
  const v = settings.volumes[id]
  return (
    <label className="pista" data-on={v > 0}>
      {TRACK_NAMES[id]}
      <input
        type="range" min={0} max={100} value={Math.round(v * 100)}
        onChange={(e) => actions.settings({ volumes: { ...settings.volumes, [id]: Number(e.target.value) / 100 } })}
      />
    </label>
  )
}

export const SoundPanel = ({ settings }: { settings: Settings }) => (
  <>
    <p className="ayuda">Mezclá los que quieras. Suenan mientras la vela está encendida y ahora, para que los pruebes.</p>
    <h3>Ambiente</h3>
    {AMBIENCE.map((t) => <Track key={t} id={t} settings={settings} />)}
    <h3>Música</h3>
    <p className="ayuda">Son capas de un mismo tema: sumá una por una y se acoplan solas. El piano lleva la melodía.</p>
    {MUSIC.map((t) => <Track key={t} id={t} settings={settings} />)}
  </>
)

const canNotify = () => 'Notification' in window && 'serviceWorker' in navigator

export const SettingsPanel = ({ settings }: { settings: Settings }) => {
  const [message, setMessage] = useState('')
  const toggleNotify = async (on: boolean) => {
    if (!on) return actions.settings({ notify: false })
    const answer = await Notification.requestPermission()
    actions.settings({ notify: answer === 'granted' })
    setMessage(answer === 'granted' ? '' : 'El navegador tiene bloqueados los avisos para esta página. Se habilitan desde sus ajustes.')
  }
  const save = () => {
    const blob = new Blob([JSON.stringify({ app: 'pabilo', candles: getState().candles }, null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `velas-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  const open = async (file: File | undefined) => {
    if (!file) return
    try {
      if (file.size > 8_000_000) throw new Error('demasiado grande')
      const raw: unknown = JSON.parse(await file.text())
      const { candles } = parseState(raw)
      if (candles.length === 0) throw new Error('sin velas')
      const n = actions.importCandles(candles)
      setMessage(n === 0 ? 'Ya tenías todas esas velas.' : n === 1 ? 'Se sumó una vela.' : `Se sumaron ${n} velas.`)
    } catch {
      setMessage('Ese archivo no es una copia de tus velas. Elegí uno que se llame «velas» y termine en .json.')
    }
  }
  return (
    <>
      <label className="tilde"><input type="checkbox" checked={settings.phrases} onChange={(e) => actions.settings({ phrases: e.target.checked })} />Mostrar frases mientras arde</label>
      {settings.phrases && <Stepper label="Una frase cada" value={settings.phraseEveryMin} step={1} min={1} max={15} show={(n) => `${n} min`} onChange={(phraseEveryMin) => actions.settings({ phraseEveryMin })} />}
      <label className="tilde"><input type="checkbox" checked={settings.chime} onChange={(e) => actions.settings({ chime: e.target.checked })} />Campanita al apagarse y al terminar el descanso</label>
      {canNotify() && <label className="tilde"><input type="checkbox" checked={settings.notify} onChange={(e) => void toggleNotify(e.target.checked)} />Avisarme si estoy en otra pestaña</label>}
      <h3>Tus velas</h3>
      <p className="ayuda">Se guardan solo en este navegador. Para pasarlas a otro dispositivo, guardá una copia acá y abrila allá.</p>
      <div className="acciones">
        <button type="button" className="secundario" onClick={save}>Guardar una copia</button>
        <label className="secundario archivo">Abrir una copia<input type="file" accept=".json,application/json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = '' }} /></label>
      </div>
      {message && <p role="status" className="falta">{message}</p>}
    </>
  )
}
