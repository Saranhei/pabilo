import { SKY_EVENTS, type SkyEvent } from '../domain/sky'
import { useEffect, useState, useSyncExternalStore } from 'react'

/** Mismo corte que en styles.css: panel al costado o panel abajo. */
export const WIDE = '(min-width: 860px), (orientation: landscape)'

export const useMedia = (query: string) =>
  useSyncExternalStore(
    (l) => {
      const m = matchMedia(query)
      m.addEventListener('change', l)
      return () => m.removeEventListener('change', l)
    },
    () => matchMedia(query).matches,
  )

export const useNow = (every: number) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}

export const usePromise = <T>(make: () => Promise<T>, key: string) => {
  const [value, setValue] = useState<T | null>(null)
  useEffect(() => {
    let alive = true
    void make().then((v) => alive && setValue(v))
    return () => void (alive = false)
    // `key` resume todo lo que usa `make`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return value
}

// ---------- Pantallas: viven en la dirección (#/estante), así el botón «atrás» funciona ----------
export type Route = { view: 'taller'; id: string | null } | { view: 'vela'; id: string } | { view: 'estante'; id: string | null } | { view: 'salita'; sky: SkyEvent | null }

const parse = (hash: string): Route | null => {
  const [view, id] = hash.replace(/^#\/?/, '').split('/')
  if (view === 'taller') return { view, id: id ?? null }
  if (view === 'vela' && id) return { view, id }
  if (view === 'estante') return { view, id: id ?? null }
  if (view === 'salita') return { view, sky: SKY_EVENTS.find((e) => e === id) ?? null }
  return null
}
export const go = (r: Route) => {
  location.hash = `/${r.view}${'id' in r && r.id ? `/${r.id}` : ''}`
}
export const useRoute = (fallback: () => Route): Route => {
  const hash = useSyncExternalStore(
    (l) => {
      addEventListener('hashchange', l)
      return () => removeEventListener('hashchange', l)
    },
    () => location.hash,
  )
  return parse(hash) ?? fallback()
}

/** Mantiene la pantalla prendida mientras la vela arde, si el dispositivo lo permite. */
export const useWakeLock = (on: boolean) =>
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (!alive) void lock.release()
      } catch {
        // Con batería baja el sistema lo niega: la cuenta sigue igual, solo se apaga la pantalla.
      }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', ask)
      void lock?.release()
    }
  }, [on])
