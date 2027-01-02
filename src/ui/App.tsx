import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { setMix, unlockAudio } from '../audio/player'
import { actions, useSaveFailed, useStore } from '../data/store'
import type { Candle } from '../domain/candle'
import { clock, progress, remainingMs } from '../domain/session'
import { fontsReady } from '../scene/paper'
import type { Stage, StageEvents } from '../scene/stage'
import { Burning } from './Burning'
import { DialIcon, NoteIcon, Sheet } from './bits'
import { loadDraft, saveDraft, starter, surprise } from './draft'
import { go, useMedia, useNow, useRoute, useWakeLock, WIDE } from './hooks'
import { announce } from './notify'
import { SettingsPanel, SoundPanel } from './Panels'
import { Lounge } from './Lounge'
import { Shelf } from './Shelf'
import { Showcase } from './Showcase'
import { StageView } from './StageView'
import { Workshop, type TabId } from './Workshop'

const LINGER_MS = 10 * 60_000
const NO_INSET = { left: 0, right: 0, top: 0, bottom: 0 }

export const App = () => {
  const { candles, settings } = useStore()
  const saveFailed = useSaveFailed()
  const active = candles.find((c) => c.session.phase === 'encendida' || c.session.phase === 'descanso')
  const route = useRoute(() => (active ? { view: 'vela', id: active.id } : candles.length > 0 ? { view: 'estante', id: null } : { view: 'taller', id: null }))
  const [ready, setReady] = useState(false)
  const [broken, setBroken] = useState(false)
  const [sheet, setSheet] = useState<'sonidos' | 'ajustes' | null>(null)
  const stage = useRef<Stage | null>(null)
  const wide = useMedia(WIDE)
  const now = useNow(1000)

  // Las etiquetas se dibujan en canvas: hay que tener las letras antes de la primera.
  useEffect(() => void fontsReady().finally(() => setReady(true)), [])

  // ---------- Taller ----------
  const [draft, setDraft] = useState<Candle>(loadDraft)
  const [selected, setSelected] = useState<string | null>(null)
  const [tab, setTab] = useState<TabId>('listas')
  const [needsPurpose, setNeedsPurpose] = useState(false)
  const editId = route.view === 'taller' ? route.id : null
  const [loadedId, setLoadedId] = useState<string | null>(null)
  if (route.view === 'taller' && editId !== loadedId) {
    // Retocar una vela guardada usa una copia; el borrador de la vela nueva queda intacto.
    const saved = candles.find((c) => c.id === editId)
    setLoadedId(editId)
    setTab(editId ? 'frasco' : 'listas')
    setDraft(saved ?? loadDraft())
    setSelected(null)
  }
  const change = useCallback((patch: Partial<Candle>) => {
    setDraft((d) => ({ ...d, ...patch }))
    if (patch.purpose?.trim()) setNeedsPurpose(false)
  }, [])
  useEffect(() => {
    if (!editId && route.view === 'taller') saveDraft(draft)
  }, [draft, editId, route.view])

  const finish = (lightIt: boolean) => {
    if (!draft.purpose.trim()) {
      setNeedsPurpose(true)
      if (tab !== 'listas') setTab('proposito')
      return
    }
    // Cuenta como creada cuando la guardás, no cuando abriste el taller.
    const candle = { ...draft, purpose: draft.purpose.trim(), createdAt: editId ? draft.createdAt : Date.now() }
    if (!actions.saveCandle(candle)) return
    if (lightIt) {
      unlockAudio()
      actions.light(candle.id, Date.now())
    }
    setSelected(null)
    if (!editId) {
      saveDraft(null)
      setDraft(starter())
    }
    go(lightIt || editId ? { view: 'vela', id: candle.id } : { view: 'estante', id: null })
  }

  // ---------- Vela ampliada y salita ----------
  const openId = route.view === 'estante' ? route.id : null
  const open = candles.find((c) => c.id === openId)
  const [full, setFull] = useState(false)
  const closeShowcase = useCallback(() => go({ view: 'estante', id: null }), [])
  useEffect(() => setFull(false), [openId])

  const inSalita = route.view === 'salita'
  const [pointed, setPointed] = useState<{ id: string; x: number; y: number } | null>(null)
  const [round, setRound] = useState(0)
  const done = useMemo(() => candles.filter((c) => c.session.phase === 'terminada').sort((a, b) => b.session.doneAt! - a.session.doneAt!), [candles])
  const seats = wide ? 12 : 7
  const guests = useMemo(() => {
    if (!inSalita) return []
    const from = (round % Math.max(1, Math.ceil(done.length / seats))) * seats
    return done.slice(from, from + seats)
  }, [inSalita, done, round, seats])

  const events: StageEvents = {
    select: setSelected,
    moveTopper: (id, x, z) => setDraft((d) => ({ ...d, toppers: d.toppers.map((t) => (t.id === id ? { ...t, x, z } : t)) })),
    tap: (onCandle) => !onCandle && closeShowcase(),
    point: setPointed,
    moveSticker: (id, angle, y) => setDraft((d) => ({ ...d, stickers: d.stickers.map((s) => (s.id === id ? { ...s, angle, y } : s)) })),
  }
  const tweak = (rot: number, size: number) => {
    const f = <T extends { id: string; rot: number; size: number }>(t: T) =>
      t.id === selected ? { ...t, rot: t.rot + rot, size: Math.min(1.7, Math.max(0.6, t.size * size)) } : t
    setDraft((d) => ({ ...d, toppers: d.toppers.map(f), stickers: d.stickers.map(f) }))
  }
  const removeSelected = () => {
    setDraft((d) => ({ ...d, toppers: d.toppers.filter((t) => t.id !== selected), stickers: d.stickers.filter((s) => s.id !== selected) }))
    setSelected(null)
  }

  // ---------- Reloj ----------
  const current = route.view === 'vela' ? candles.find((c) => c.id === route.id) : undefined
  const lit = candles.find((c) => c.session.phase === 'encendida')
  useEffect(() => {
    const tick = () => {
      for (const { candle, event } of actions.tick(Date.now())) {
        announce(candle, event)
        if (event === 'descansoListo' || event === 'terminada') setLingerUntil(Date.now() + LINGER_MS)
      }
    }
    tick()
    const id = setInterval(tick, 500)
    // Cambiar de pestaña, minimizar, bloquear el celular o pasar a otra ventana: todo cuenta como salir.
    const out = () => actions.presence(false, Date.now())
    const back = () => {
      tick()
      actions.presence(true, Date.now())
    }
    const seen = () => (document.visibilityState === 'hidden' ? out() : back())
    back()
    document.addEventListener('visibilitychange', seen)
    addEventListener('pagehide', out)
    addEventListener('blur', out)
    addEventListener('focus', back)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', seen)
      removeEventListener('pagehide', out)
      removeEventListener('blur', out)
      removeEventListener('focus', back)
    }
  }, [])
  useEffect(() => {
    document.title = active ? `${clock(remainingMs(active.session, active.plan, now))} ${active.session.phase === 'descanso' ? 'de descanso' : active.purpose}` : 'Pabilo'
  }, [active, now])
  useWakeLock(lit !== undefined || inSalita)

  // ---------- Sonido ----------
  // En el descanso la música sigue. Después espera un rato a que vuelvas a encender, y recién ahí se va.
  const [lingerUntil, setLingerUntil] = useState(0)
  const audible = active !== undefined || now < lingerUntil || inSalita || sheet === 'sonidos'
  useEffect(() => setMix(settings.volumes, audible), [settings.volumes, audible])
  useEffect(() => {
    // Si la página se abrió con una vela ya encendida, el primer toque en cualquier lado trae el sonido.
    const f = () => audible && unlockAudio()
    addEventListener('pointerdown', f)
    return () => removeEventListener('pointerdown', f)
  }, [audible])

  useEffect(() => {
    if ((route.view === 'vela' && !current) || (openId && !open)) go({ view: 'estante', id: null })
  }, [route.view, current, openId, open])

  const editing = route.view === 'taller'
  const shown = editing ? draft : current ?? open ?? null
  const inset = useMemo(() => {
    if (editing) return { ...NO_INSET, top: wide ? 70 : 34, bottom: 66 }
    const w = innerWidth
    const h = innerHeight
    if (inSalita) return { ...NO_INSET, top: 54, bottom: 84 }
    if (openId) return { ...NO_INSET, top: 46, bottom: h < 500 ? 120 : 176 }
    return wide ? { left: w * 0.46, right: w * 0.04, top: 40, bottom: 30 } : { ...NO_INSET, top: Math.min(150, h * 0.17), bottom: Math.min(h * 0.43, 350) }
    // `now` no hace falta: se recalcula al girar el dispositivo o cambiar de pantalla.
  }, [editing, wide, inSalita, openId])

  const phase = route.view === 'vela' ? current?.session.phase : undefined
  const shownLit = !editing && shown?.session.phase === 'encendida'
  const shownProgress = !shown || (open && full) ? 0 : progress(shown.session, shown.plan, now)
  return (
    <div className="app" data-view={route.view} data-phase={phase} data-ampliada={open ? '' : undefined}>
      <header className="barra">
        <nav aria-label="Secciones">
          <a href="#/taller" aria-current={editing ? 'page' : undefined}>Taller</a>
          {active && <a href={`#/vela/${active.id}`} aria-current={current?.id === active.id ? 'page' : undefined}>{active.session.phase === 'descanso' ? 'Descanso' : 'Encendida'}</a>}
          <a href="#/estante" aria-current={route.view === 'estante' ? 'page' : undefined}>Estante</a>
          {(done.length > 0 || inSalita) && <a href="#/salita" className="a-la-salita" aria-current={inSalita ? 'page' : undefined} onClick={unlockAudio}>Salita</a>}
        </nav>
        <div>
          <button type="button" className="texto" onClick={() => { unlockAudio(); setSheet('sonidos') }}><NoteIcon /><span>Sonidos</span></button>
          <button type="button" className="texto" onClick={() => setSheet('ajustes')}><DialIcon /><span>Ajustes</span></button>
        </div>
      </header>

      <div className="escena">
        {broken
          ? <p className="sin-3d">Este navegador no puede mostrar 3D. Probá con Safari, Chrome o Firefox actualizados. El reloj funciona igual.</p>
          : ready && (
            <StageView
              candle={shown} mode={inSalita ? 'salita' : open ? 'vitrina' : 'mesa'} guests={guests} sky={route.view === 'salita' ? route.sky : null} progress={shownProgress} lit={shownLit} gentle={shown?.session.phase === 'descanso' || shown?.session.phase === 'terminada'}
              editing={editing} selected={selected} inset={inset} events={events} label={shown ? `Vela en 3D: ${shown.purpose || 'sin propósito todavía'}` : 'Vela'}
              onStage={(s) => void (stage.current = s)} onError={() => setBroken(true)}
            />
          )}
        {editing && (
          <div className="herramientas">
            {selected ? <>
              <button type="button" onClick={() => tweak(0.3, 1)}>Girar</button>
              <button type="button" onClick={() => tweak(0, 1 / 1.12)}>Achicar</button>
              <button type="button" onClick={() => tweak(0, 1.12)}>Agrandar</button>
              <button type="button" onClick={removeSelected}>Sacar</button>
            </> : <>
              <button type="button" onClick={() => stage.current?.faceFront()}>De frente</button>
              <button type="button" onClick={() => setDraft(surprise)}>Sorprendeme</button>
            </>}
          </div>
        )}
      </div>

      {editing && (
        <div className="panel">
          <Workshop candle={draft} change={change} tab={tab} setTab={setTab} select={setSelected} frontAngle={() => stage.current?.frontAngle ?? 0} needsPurpose={needsPurpose} isNew={!editId} />
          <footer>
            <button type="button" className="principal" onClick={() => finish(!editId)}>{editId ? 'Guardar cambios' : 'Encender'}</button>
            {editId
              ? <button type="button" className="texto" onClick={() => go({ view: 'vela', id: editId })}>Cancelar</button>
              : <button type="button" className="texto" onClick={() => finish(false)}>Guardar para después</button>}
          </footer>
        </div>
      )}
      {current && (
        <Burning
          candle={current} settings={settings}
          onLight={() => { unlockAudio(); actions.light(current.id, Date.now()) }}
          onSnuff={() => { setLingerUntil(0); actions.snuff(current.id, Date.now()) }}
          onShorten={() => actions.shortenRest(current.id)}
          onEdit={() => go({ view: 'taller', id: current.id })}
          onDelete={() => { actions.deleteCandle(current.id); go({ view: 'estante', id: null }) }}
          onShelf={() => go({ view: 'estante', id: null })}
          onNew={() => go({ view: 'taller', id: null })}
        />
      )}
      {route.view === 'estante' && ready && (
        <Shelf
          candles={candles} covered={open !== undefined} onOpen={(id) => go({ view: 'estante', id })}
          onNew={() => go({ view: 'taller', id: null })} onSalita={() => { unlockAudio(); go({ view: 'salita', sky: null }) }}
        />
      )}
      {open && (
        <Showcase
          candle={open} full={full} setFull={setFull} onClose={closeShowcase} onUse={() => go({ view: 'vela', id: open.id })}
          onDelete={() => { actions.deleteCandle(open.id); closeShowcase() }}
        />
      )}
      {inSalita && <Lounge done={done} shown={guests} pointed={pointed} onMore={() => setRound((r) => r + 1)} onShelf={closeShowcase} />}

      {saveFailed && <p className="alerta" role="alert">Este navegador no deja guardar. Tus velas se van a perder al cerrar: salí del modo privado o liberá espacio.</p>}
      <Sheet title="Sonidos" open={sheet === 'sonidos'} onClose={() => setSheet(null)}><SoundPanel settings={settings} /></Sheet>
      <Sheet title="Ajustes" open={sheet === 'ajustes'} onClose={() => setSheet(null)}><SettingsPanel settings={settings} /></Sheet>
    </div>
  )
}

