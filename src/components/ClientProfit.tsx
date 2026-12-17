import { useState } from 'react'
import { MONTHS_LONG, money, today } from '../lib/dates'
import { addMonths } from '../lib/recurring'
import { clientBilled, clientMinutes } from '../lib/stats'
import { entryMonth, formatHours, sumMinutes } from '../lib/time'
import type { Client } from '../lib/types'
import { useApp } from '../state/store'
import { Avatar, Card, CardHeader, Icon } from './ui'

export const monthName = (period: string) => {
  const [y, m] = period.split('-').map(Number)
  return `${MONTHS_LONG[m - 1]} ${y}`
}

/** Valor por hora de referencia para comparar (se guarda en este dispositivo). */
export function getHourTarget(): number {
  return Number(localStorage.getItem('mdos-valor-hora') ?? 0) || 0
}

/** Horas del mes contra lo que paga el cliente. */
export function ClientProfitCard({ client }: { client: Client }) {
  const { db, members, openTask } = useApp()
  const [month, setMonth] = useState(today().slice(0, 7))
  const minutes = clientMinutes(db, client.id, month)
  const billed = clientBilled(db, client.id, month)
  const perHour = minutes > 0 && billed > 0 ? billed / (minutes / 60) : null
  const target = getHourTarget()
  const taskIds = new Set(db.tasks.filter((t) => t.client_id === client.id).map((t) => t.id))
  const entries = db.time_entries.filter((e) => taskIds.has(e.task_id) && entryMonth(e) === month)
  const byPerson = members.map((m) => ({ m, min: sumMinutes(entries.filter((e) => e.user_id === m.id)) })).filter((x) => x.min > 0)
  const byTask = [...taskIds]
    .map((id) => ({ task: db.tasks.find((t) => t.id === id)!, min: sumMinutes(entries.filter((e) => e.task_id === id)) }))
    .filter((x) => x.min > 0)
    .sort((a, b) => b.min - a.min)
    .slice(0, 5)

  return (
    <Card>
      <CardHeader
        title="Horas y rentabilidad"
        icon="clock"
        action={
          <div className="flex items-center gap-1 text-sm">
            <button onClick={() => setMonth(addMonths(month, -1))} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Mes anterior">
              <Icon name="chevronLeft" size={16} />
            </button>
            <span className="w-32 text-center font-medium text-slate-700">{monthName(month)}</span>
            <button onClick={() => setMonth(addMonths(month, 1))} disabled={month >= today().slice(0, 7)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Mes siguiente">
              <Icon name="chevronRight" size={16} />
            </button>
          </div>
        }
      />
      <div className="grid grid-cols-3 gap-3 px-5 pt-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xl font-bold text-slate-900">{formatHours(minutes)}</p>
          <p className="text-xs text-slate-500">dedicadas</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xl font-bold text-slate-900">{money(billed)}</p>
          <p className="text-xs text-slate-500">facturado del mes</p>
        </div>
        <div className={`rounded-xl p-3 ${perHour == null ? 'bg-slate-50' : target && perHour < target ? 'bg-rose-50' : 'bg-emerald-50'}`}>
          <p className={`text-xl font-bold ${perHour == null ? 'text-slate-400' : target && perHour < target ? 'text-rose-700' : 'text-emerald-700'}`}>{perHour == null ? '—' : money(perHour)}</p>
          <p className="text-xs text-slate-500">por hora{target ? ` · meta ${money(target)}` : ''}</p>
        </div>
      </div>
      {minutes === 0 ? (
        <p className="px-5 py-4 text-sm text-slate-500">Sin horas anotadas este mes. Prendé el reloj en las tareas (o cargá el tiempo a mano) para ver si este cliente rinde.</p>
      ) : (
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Quién</p>
            {byPerson.map(({ m, min }) => (
              <p key={m.id} className="flex items-center gap-2 py-1 text-sm">
                <Avatar member={m} size={22} /> <span className="flex-1">{m.name}</span> <b className="tabular-nums">{formatHours(min)}</b>
              </p>
            ))}
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Lo que más tiempo llevó</p>
            {byTask.map(({ task, min }) => (
              <button key={task.id} onClick={() => openTask(task.id)} className="flex w-full items-center gap-2 py-1 text-left text-sm hover:text-[#18375d]">
                <span className="min-w-0 flex-1 truncate">{task.title}</span> <b className="tabular-nums">{formatHours(min)}</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
