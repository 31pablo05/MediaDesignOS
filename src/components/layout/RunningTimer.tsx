import { clock, runningEntry } from '../../lib/time'
import { useApp } from '../../state/store'
import { useTick } from '../tasks/TimePanel'
import { Icon } from '../ui'

/** Chip arriba a la derecha mientras tu reloj está corriendo: para no olvidarlo prendido. */
export default function RunningTimer() {
  const { db, me, openTask, actions } = useApp()
  const entry = runningEntry(db, me.id)
  useTick(!!entry)
  if (!entry) return null
  const task = db.tasks.find((t) => t.id === entry.task_id)
  return (
    <div className="flex items-center overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800">
      <button onClick={() => openTask(entry.task_id)} className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm hover:bg-emerald-100" title={`Trabajando en "${task?.title ?? 'una tarea'}"`}>
        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
        <span className="font-mono font-semibold tabular-nums">{clock(entry.started_at)}</span>
        <span className="hidden max-w-40 truncate xl:inline">{task?.title}</span>
      </button>
      <button onClick={() => actions.stopTimer(entry)} className="border-l border-emerald-200 px-2 py-1.5 hover:bg-emerald-100" title="Pausar el reloj" aria-label="Pausar el reloj">
        <Icon name="pause" size={15} />
      </button>
    </div>
  )
}
