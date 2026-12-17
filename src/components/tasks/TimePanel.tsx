import { useEffect, useState } from 'react'
import { shortDate, today, toISODate } from '../../lib/dates'
import { clock, entryMinutes, formatMinutes, runningEntry, sumMinutes } from '../../lib/time'
import type { Task } from '../../lib/types'
import { useApp } from '../../state/store'
import { Avatar, Button, Icon, Input } from '../ui'

/** Se redibuja cada segundo mientras haya un reloj corriendo. */
export function useTick(active: boolean, ms = 1000) {
  const [, setN] = useState(0)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setN((n) => n + 1), ms)
    return () => clearInterval(id)
  }, [active, ms])
}

/** Tiempo dedicado a la tarea: reloj play/pausa y carga a mano. */
export function TimePanel({ task }: { task: Task }) {
  const { db, me, actions, member } = useApp()
  const [adding, setAdding] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const entries = db.time_entries.filter((e) => e.task_id === task.id).sort((a, b) => b.started_at.localeCompare(a.started_at))
  const mine = runningEntry(db, me.id)
  const runningHere = mine?.task_id === task.id ? mine : undefined
  const othersRunning = entries.filter((e) => !e.ended_at && e.minutes == null && e.user_id !== me.id)
  useTick(!!runningHere || othersRunning.length > 0)
  const total = sumMinutes(entries)

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="flex flex-1 items-center gap-2 text-sm font-semibold text-slate-800">
          <Icon name="clock" size={16} className="text-slate-500" /> Tiempo dedicado
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{formatMinutes(total)}</span>
        </h3>
        {runningHere ? (
          <Button size="sm" variant="danger" onClick={() => actions.stopTimer(runningHere)}>
            <Icon name="pause" size={14} /> Pausar <span className="font-mono tabular-nums">{clock(runningHere.started_at)}</span>
          </Button>
        ) : (
          <Button size="sm" onClick={() => actions.startTimer(task)} title={mine ? 'Para el reloj de la otra tarea y lo prende en esta' : 'Prende el reloj mientras trabajás'}>
            <Icon name="play" size={14} /> Empezar reloj
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => setAdding((v) => !v)}>
          <Icon name="plus" size={14} /> Cargar tiempo
        </Button>
      </div>

      {othersRunning.map((e) => (
        <p key={e.id} className="mb-2 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> {member(e.user_id)?.name} está trabajando en esta tarea · {clock(e.started_at)}
        </p>
      ))}

      {adding && <AddTimeForm onCancel={() => setAdding(false)} onSave={async (min, day, note) => { await actions.addTime(task, min, day, note); setAdding(false) }} />}

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">Todavía no se anotó tiempo. Sirve para saber cuánto lleva cada pieza y si un cliente rinde.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {(showAll ? entries : entries.slice(0, 4)).map((e) => {
            const running = !e.ended_at && e.minutes == null
            return (
              <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
                <Avatar member={member(e.user_id)} size={22} />
                <span className="min-w-0 flex-1 truncate text-slate-600">
                  {member(e.user_id)?.name ?? '—'} · {shortDate(toISODate(new Date(e.started_at)))}
                  {e.note && <span className="text-slate-400"> · {e.note}</span>}
                </span>
                <span className={`font-medium tabular-nums ${running ? 'text-emerald-600' : 'text-slate-800'}`}>{running ? `${clock(e.started_at)} ⏱` : formatMinutes(entryMinutes(e))}</span>
                {e.user_id === me.id && !running && (
                  <button onClick={() => confirm('¿Borrar este registro de tiempo?') && actions.deleteTimeEntry(e.id)} className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-500" title="Borrar">
                    <Icon name="trash" size={13} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {entries.length > 4 && (
        <button onClick={() => setShowAll((v) => !v)} className="mt-1 text-xs font-medium text-[#18375d] hover:underline">
          {showAll ? 'Ver menos' : `Ver los ${entries.length} registros`}
        </button>
      )}
    </section>
  )
}

function AddTimeForm({ onSave, onCancel }: { onSave: (minutes: number, day: string, note: string) => Promise<void>; onCancel: () => void }) {
  const [h, setH] = useState('')
  const [m, setM] = useState('')
  const [day, setDay] = useState(today())
  const [note, setNote] = useState('')
  const minutes = (Number(h.replace(',', '.')) || 0) * 60 + (Number(m) || 0)
  return (
    <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[80px_80px_1fr]">
      <label className="text-xs text-slate-500">
        Horas
        <Input type="number" min="0" step="0.5" value={h} onChange={(e) => setH(e.target.value)} placeholder="0" autoFocus />
      </label>
      <label className="text-xs text-slate-500">
        Minutos
        <Input type="number" min="0" max="59" value={m} onChange={(e) => setM(e.target.value)} placeholder="0" />
      </label>
      <label className="col-span-2 text-xs text-slate-500 sm:col-span-1">
        Día
        <Input type="date" value={day} max={today()} onChange={(e) => setDay(e.target.value)} />
      </label>
      <label className="col-span-2 text-xs text-slate-500 sm:col-span-3">
        Nota (opcional)
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Edición, reunión con el cliente…" />
      </label>
      <div className="col-span-2 flex justify-end gap-2 sm:col-span-3">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button size="sm" disabled={minutes <= 0 || !day} onClick={() => onSave(minutes, day, note)}>
          Anotar {minutes > 0 ? formatMinutes(minutes) : ''}
        </Button>
      </div>
    </div>
  )
}
