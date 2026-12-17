import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getHourTarget, monthName } from '../components/ClientProfit'
import { Avatar, Card, CardHeader, Icon, Input, PageHeader, Select } from '../components/ui'
import { daysFromToday, localDay, money, parseDate, today } from '../lib/dates'
import { addMonths } from '../lib/recurring'
import { clientBilled, clientMinutes, doneAt, monthStats, type MonthStats } from '../lib/stats'
import { formatHours } from '../lib/time'
import { useApp } from '../state/store'

const GOAL_KEY = 'mdos-meta-a-tiempo'
const getGoal = () => Number(localStorage.getItem(GOAL_KEY) ?? 80) || 80

/**
 * Números del estudio: lo justo para decidir en qué mejorar.
 * Se calcula todo con lo que ya está cargado (tareas, revisiones, tiempo y cobros).
 */
export default function Numeros() {
  const { db, members, openTask, clientName } = useApp()
  const current = today().slice(0, 7)
  const [month, setMonth] = useState(current)
  const [person, setPerson] = useState('')
  const [goal, setGoal] = useState(getGoal)
  const [hourTarget, setHourTarget] = useState(getHourTarget)

  const stats = useMemo(() => monthStats(db, month, person || undefined), [db, month, person])
  const prev = useMemo(() => monthStats(db, addMonths(month, -1), person || undefined), [db, month, person])
  const trend = useMemo(() => Array.from({ length: 6 }, (_, i) => monthStats(db, addMonths(month, i - 5), person || undefined)), [db, month, person])

  const late = stats.done
    .filter((t) => t.due_date && localDay(doneAt(t, db)!) > t.due_date)
    .map((t) => ({ t, days: Math.round((parseDate(localDay(doneAt(t, db)!)).getTime() - parseDate(t.due_date!).getTime()) / 864e5) }))
    .sort((a, b) => b.days - a.days)

  const people = members.map((m) => {
    const s = monthStats(db, month, m.id)
    const open = db.tasks.filter((t) => t.assignee_id === m.id && t.stage !== 'aprobado')
    return { m, s, open: open.length, working: open.filter((t) => t.stage === 'en_trabajo').length, overdue: open.filter((t) => t.due_date && daysFromToday(t.due_date) < 0).length }
  })

  const clients = db.clients
    .map((c) => {
      const created = db.tasks.filter((t) => t.client_id === c.id && localDay(t.created_at).slice(0, 7) === month).length
      const done = stats.done.filter((t) => t.client_id === c.id).length
      const min = clientMinutes(db, c.id, month)
      const billed = clientBilled(db, c.id, month)
      const clientChanges = db.client_reviews.filter((r) => r.status === 'cambios' && r.responded_at && localDay(r.responded_at).slice(0, 7) === month && db.tasks.find((t) => t.id === r.task_id)?.client_id === c.id).length
      return { c, created, done, min, billed, perHour: min > 0 && billed > 0 ? billed / (min / 60) : null, clientChanges }
    })
    .filter((x) => x.created || x.done || x.min || x.billed)
    .sort((a, b) => b.created + b.done - (a.created + a.done) || b.min - a.min)

  const saveGoal = (v: number) => {
    setGoal(v)
    localStorage.setItem(GOAL_KEY, String(v))
  }
  const saveHourTarget = (v: number) => {
    setHourTarget(v)
    localStorage.setItem('mdos-valor-hora', String(v))
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Números del estudio"
        icon="chart"
        subtitle="Cuánto se entrega, cuánto sale a tiempo y dónde se va el tiempo. Para saber en qué mejorar."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Persona">
              <option value="">Todo el estudio</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-1 py-1">
              <button onClick={() => setMonth(addMonths(month, -1))} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Mes anterior">
                <Icon name="chevronLeft" size={16} />
              </button>
              <span className="w-36 text-center text-sm font-semibold text-slate-800">{monthName(month)}</span>
              <button onClick={() => setMonth(addMonths(month, 1))} disabled={month >= current} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Mes siguiente">
                <Icon name="chevronRight" size={16} />
              </button>
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OnTimeTile stats={stats} prev={prev} goal={goal} />
        <Tile
          label="Terminadas"
          value={String(stats.done.length)}
          sub={`${stats.pieces} piezas de contenido · ${stats.done.length - stats.pieces} otras`}
          delta={stats.done.length - prev.done.length}
          deltaUnit=""
        />
        <Tile
          label="Aprobadas a la primera"
          value={stats.firstTryPct == null ? '—' : `${stats.firstTryPct}%`}
          sub={stats.avgRounds == null ? 'Sin revisiones este mes' : `${stats.avgRounds.toLocaleString('es-AR', { maximumFractionDigits: 1 })} vueltas de cambios en promedio`}
          delta={stats.firstTryPct != null && prev.firstTryPct != null ? stats.firstTryPct - prev.firstTryPct : null}
          deltaUnit=" pts"
        />
        <Tile label="Horas anotadas" value={formatHours(stats.minutes)} sub={stats.clientChanges || stats.clientApproved ? `Clientes: ${stats.clientApproved} aprobaron · ${stats.clientChanges} pidieron cambios` : 'Con el reloj de cada tarea'} delta={null} deltaUnit="" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Últimos 6 meses" icon="chart" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400">
                  <th className="px-5 py-2 font-medium">Mes</th>
                  <th className="px-3 py-2 font-medium">Terminadas</th>
                  <th className="px-3 py-2 font-medium">A tiempo</th>
                  <th className="px-3 py-2 text-right font-medium">A la primera</th>
                  <th className="px-5 py-2 text-right font-medium">Horas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trend.map((s) => {
                  const maxDone = Math.max(1, ...trend.map((x) => x.done.length))
                  return (
                    <tr key={s.month} className={s.month === month ? 'bg-cyan-50/50' : ''}>
                      <td className="whitespace-nowrap px-5 py-2.5 font-medium text-slate-700">{monthName(s.month)}</td>
                      <td className="px-3 py-2.5">
                        <Bar value={s.done.length} max={maxDone} label={String(s.done.length)} color="bg-[#18375d]" title={`${s.done.length} terminadas en ${monthName(s.month)}`} />
                      </td>
                      <td className="px-3 py-2.5">
                        {s.onTimePct == null ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <Bar value={s.onTimePct} max={100} label={`${s.onTimePct}%`} color={s.onTimePct >= goal ? 'bg-emerald-500' : 'bg-amber-500'} title={`${s.onTime} de ${s.withDue} con fecha salieron a tiempo`} goal={goal} />
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">{s.firstTryPct == null ? '—' : `${s.firstTryPct}%`}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums text-slate-700">{formatHours(s.minutes)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">
            La línea en “A tiempo” es la meta ({goal}%). Verde: se cumplió. Ámbar: quedó abajo.
          </p>
        </Card>

        <Card>
          <CardHeader title="Salieron tarde" icon="alert" count={late.length} />
          {late.length === 0 ? (
            <p className="px-5 py-4 text-sm text-slate-500">{stats.withDue ? '¡Todo lo que tenía fecha salió a tiempo! 🎉' : 'Este mes no se terminaron tareas con fecha.'}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {late.slice(0, 8).map(({ t, days }) => (
                <li key={t.id}>
                  <button onClick={() => openTask(t.id)} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-slate-50">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800">{t.title}</span>
                      <span className="block truncate text-xs text-slate-500">{clientName(t.client_id) || 'MediaDesign'}</span>
                    </span>
                    <span className="shrink-0 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">+{days} {days === 1 ? 'día' : 'días'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">Mirá si se repite un cliente o un tipo de pieza: ahí está la mejora.</p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Por persona" icon="users" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-400">
                <th className="px-5 py-2 font-medium">Persona</th>
                <th className="px-3 py-2 text-right font-medium">Terminadas</th>
                <th className="px-3 py-2 text-right font-medium">A tiempo</th>
                <th className="px-3 py-2 text-right font-medium">A la primera</th>
                <th className="px-3 py-2 text-right font-medium">Horas</th>
                <th className="px-3 py-2 text-right font-medium">Abiertas hoy</th>
                <th className="px-5 py-2 text-right font-medium">Vencidas hoy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {people.map(({ m, s, open, working, overdue }) => (
                <tr key={m.id}>
                  <td className="px-5 py-2.5">
                    <span className="flex items-center gap-2 font-medium text-slate-800">
                      <Avatar member={m} size={26} /> {m.name}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{s.done.length}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{s.onTimePct == null ? '—' : `${s.onTimePct}%`}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{s.firstTryPct == null ? '—' : `${s.firstTryPct}%`}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatHours(s.minutes)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {open} <span className="text-xs text-slate-400">({working} en trabajo)</span>
                  </td>
                  <td className={`px-5 py-2.5 text-right tabular-nums ${overdue ? 'font-semibold text-rose-600' : ''}`}>{overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Por cliente" icon="folder" />
        {clients.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-500">Sin movimiento de clientes en {monthName(month).toLowerCase()}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400">
                  <th className="px-5 py-2 font-medium">Cliente</th>
                  <th className="px-3 py-2 text-right font-medium">Tareas nuevas</th>
                  <th className="px-3 py-2 text-right font-medium">Terminadas</th>
                  <th className="px-3 py-2 text-right font-medium">Cambios del cliente</th>
                  <th className="px-3 py-2 text-right font-medium">Horas</th>
                  <th className="px-3 py-2 text-right font-medium">Facturado</th>
                  <th className="px-5 py-2 text-right font-medium">Por hora</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((x) => (
                  <tr key={x.c.id}>
                    <td className="px-5 py-2.5">
                      <Link to={`/clientes/${x.c.id}`} className="font-medium text-slate-800 hover:underline">
                        {x.c.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{x.created}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{x.done}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{x.clientChanges || '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{x.min ? formatHours(x.min) : '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{x.billed ? money(x.billed) : '—'}</td>
                    <td className={`px-5 py-2.5 text-right font-semibold tabular-nums ${x.perHour == null ? 'text-slate-300' : hourTarget && x.perHour < hourTarget ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {x.perHour == null ? '—' : money(x.perHour)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">
          “Por hora” = lo facturado del mes dividido las horas anotadas. {hourTarget ? `En rojo, los que quedan debajo de ${money(hourTarget)} la hora.` : 'Poné un valor hora de referencia abajo para marcar en rojo los que rinden menos.'}
        </p>
      </Card>

      <Card>
        <CardHeader title="Metas" icon="check" />
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
          <label className="text-sm text-slate-600">
            Meta de entregas a tiempo (%)
            <Input type="number" min={0} max={100} value={goal} onChange={(e) => saveGoal(Math.min(100, Math.max(0, Number(e.target.value) || 0)))} />
          </label>
          <label className="text-sm text-slate-600">
            Valor hora de referencia (ARS)
            <Input type="number" min={0} value={hourTarget || ''} placeholder="Ej.: 15000" onChange={(e) => saveHourTarget(Math.max(0, Number(e.target.value) || 0))} />
          </label>
        </div>
        <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">Se guardan en este dispositivo.</p>
      </Card>
    </div>
  )
}

function OnTimeTile({ stats, prev, goal }: { stats: MonthStats; prev: MonthStats; goal: number }) {
  const pct = stats.onTimePct
  const ok = pct != null && pct >= goal
  return (
    <div className={`rounded-2xl border p-4 ${pct == null ? 'border-slate-200/80 bg-white' : ok ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60'}`}>
      <p className="text-xs font-medium text-slate-500">Entregas a tiempo</p>
      <p className={`mt-1 text-3xl font-extrabold tabular-nums ${pct == null ? 'text-slate-300' : ok ? 'text-emerald-700' : 'text-amber-700'}`}>{pct == null ? '—' : `${pct}%`}</p>
      <p className="mt-0.5 text-xs text-slate-500">{stats.withDue ? `${stats.onTime} de ${stats.withDue} con fecha · meta ${goal}%` : 'Ninguna terminada tenía fecha'}</p>
      {pct != null && prev.onTimePct != null && <Delta value={pct - prev.onTimePct} unit=" pts" />}
    </div>
  )
}

function Tile({ label, value, sub, delta, deltaUnit }: { label: string; value: string; sub: string; delta: number | null; deltaUnit: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900">{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{sub}</p>
      {delta != null && <Delta value={delta} unit={deltaUnit} />}
    </div>
  )
}

function Delta({ value, unit }: { value: number; unit: string }) {
  if (value === 0) return <p className="mt-1 text-xs text-slate-400">= igual que el mes anterior</p>
  const up = value > 0
  return (
    <p className={`mt-1 text-xs font-semibold ${up ? 'text-emerald-700' : 'text-rose-600'}`}>
      {up ? '▲' : '▼'} {Math.abs(value)}
      {unit} vs. mes anterior
    </p>
  )
}

function Bar({ value, max, label, color, title, goal }: { value: number; max: number; label: string; color: string; title: string; goal?: number }) {
  return (
    <div className="flex items-center gap-2" title={title}>
      <div className="relative h-2.5 w-24 rounded-full bg-slate-100 sm:w-32">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(value > 0 ? 3 : 0, (value / max) * 100)}%` }} />
        {goal != null && <span className="absolute -top-0.5 h-3.5 w-0.5 rounded bg-slate-500" style={{ left: `${goal}%` }} />}
      </div>
      <span className="w-10 text-xs font-semibold tabular-nums text-slate-700">{label}</span>
    </div>
  )
}
