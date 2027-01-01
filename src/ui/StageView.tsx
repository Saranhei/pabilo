import { useEffect, useRef } from 'react'
import { Stage, type StageEvents, type StageProps } from '../scene/stage'

type Props = StageProps & { events: StageEvents; label: string; onStage: (s: Stage | null) => void; onError: () => void }

export const StageView = ({ events, label, onStage, onError, ...props }: Props) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)
  const latest = useRef(events)
  latest.current = events

  useEffect(() => {
    try {
      stage.current = new Stage(canvas.current!, {
        select: (id) => latest.current.select(id),
        moveTopper: (...a) => latest.current.moveTopper(...a),
        moveSticker: (...a) => latest.current.moveSticker(...a),
        tap: (on) => latest.current.tap(on),
        point: (at) => latest.current.point(at),
      })
      onStage(stage.current)
    } catch (e) {
      console.error(e)
      onError()
    }
    return () => {
      stage.current?.dispose()
      stage.current = null
      onStage(null)
    }
    // La escena se crea una sola vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => stage.current?.set(props))

  return <canvas ref={canvas} className="escena-lienzo" tabIndex={0} role="img" aria-label={`${label}. Girala con las flechas o arrastrando.`} />
}
