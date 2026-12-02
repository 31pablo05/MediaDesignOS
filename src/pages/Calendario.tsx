import { useMemo, useState } from 'react'
import { Button, Card, EmptyState, Field, Icon, Input, Modal, PageHeader, Select, Tabs, Textarea } from '../components/ui'
import { addDays, fromLocalInput, MONTHS_LONG, shortDate, timeOf, toISODate, toLocalInput, today } from '../lib/dates'
import { EVENT_DOT, EVENT_LABEL } from '../lib/labels'
import { createOpener } from '../lib/opener'
import type { CalEvent, EventType } from '../lib/types'
import { useApp } from '../state/store'

const opener = createOpener<{ event?: CalEvent; date?: string }>()
export const openEventForm = (opts: { event?: CalEvent; date?: string } = {}) => opener.open(opts)

interface Item {
  key: string
  date: string
  time?: string
  title: string
  kind: 'event' | 'due' | 'scheduled'
  dot: string
  onClick: () => void
}

export default function Calendario() {
  const { db, openTask, clientName } = useApp()
  const [view, setView] = useState<'mes' | 'agenda'>(() => (window.innerWidth < 768 ? 'agenda' : 'mes'))
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selected, setSelected] = useState<string>(today())

  const items = useMemo<Item[]>(() => {
    const out: Item[] = []
    db.events.forEach((e) =>
      out.push({ key: e.id, date: toISODate(new Date(e.starts_at)), time: timeOf(e.starts_at), title: e.title, kind: 'event', dot: EVENT_DOT[e.type], onClick: () => openEventForm({ event: e }) }),
    )
    db.tasks.forEach((t) => {
      if (t.due_date && t.stage !== 'aprobado')
        out.push({ key: `due-${t.id}`, date: t.due_date, title: `${t.title}${t.client_id ? ' · ' + clientName(t.client_id) : ''}`, kind: 'due', dot: 'bg-amber-400', onClick: () => openTask(t.id) })
      if (t.scheduled_at && t.output_status === 'programado')
        out.push({ key: `pub-${t.id}`, date: toISODate(new Date(t.scheduled_at)), time: timeOf(t.scheduled_at), title: t.title, kind: 'scheduled', dot: 'bg-[#ff00ff]', onClick: () => openTask(t.id) })
    })
    return out.sort((a, b) => (a.date + (a.time ?? '99')).localeCompare(b.date + (b.time ?? '99')))
  }, [db.events, db.tasks, openTask, clientName])

  const byDate = (d: string) => items.filter((i) => i.date === d)

  const days = useMemo(() => {
    const first = new Date(cursor)
    const offset = (first.getDay() + 6) % 7 // lunes primero
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset)
    return Array.from({ length: 42 }, (_, i) => toISODate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)))
  }, [cursor])

  const month = cursor.getMonth()
  const t = today()

  return (
    <div>
      <PageHeader
        title="Calendario"
        icon="calendar"
        subtitle="Eventos, entregas y publicaciones programadas en un solo lugar."
        actions={
          <>
            <Tabs value={view} onChange={setView} items={[{ value: 'mes', label: 'Mes' }, { value: 'agenda', label: 'Agenda' }]} />
            <Button onClick={() => openEventForm({ date: selected })}>
              <Icon name="plus" size={16} /> Nuevo evento
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
        <Legend dot="bg-sky-500" label="Reunión" />
        <Legend dot="bg-fuchsia-500" label="Grabación" />
        <Legend dot="bg-emerald-500" label="Visita" />
        <Legend dot="bg-amber-400" label="Vencimiento de tarea" />
        <Legend dot="bg-[#ff00ff]" label="Publicación programada" />
      </div>

      {view === 'mes' ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h2 className="text-lg font-bold text-slate-900">
                {MONTHS_LONG[month]} {cursor.getFullYear()}
              </h2>
              <div className="flex items-center gap-1">
                <button onClick={() => setCursor(new Date(cursor.getFullYear(), month - 1, 1))} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Mes anterior">
                  <Icon name="chevronLeft" />
                </button>
                <button
                  onClick={() => {
                    const d = new Date()
                    setCursor(new Date(d.getFullYear(), d.getMonth(), 1))
                    setSelected(t)
                  }}
                  className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Hoy
                </button>
                <button onClick={() => setCursor(new Date(cursor.getFullYear(), month + 1, 1))} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Mes siguiente">
                  <Icon name="chevronRight" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70 text-center text-xs font-semibold text-slate-500">
              {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const its = byDate(d)
                const inMonth = Number(d.slice(5, 7)) - 1 === month
                return (
                  <button
                    key={d}
                    onClick={() => setSelected(d)}
                    className={`min-h-24 border-b border-r border-slate-100 p-1.5 text-left align-top transition hover:bg-cyan-50/40 ${selected === d ? 'bg-cyan-50/70' : ''} ${inMonth ? '' : 'bg-slate-50/50'}`}
                  >
                    <span className={`mb-1 inline-grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${d === t ? 'bg-[#18375d] text-white' : inMonth ? 'text-slate-700' : 'text-slate-300'}`}>
                      {Number(d.slice(8))}
                    </span>
                    <div className="space-y-0.5">
                      {its.slice(0, 3).map((i) => (
                        <p key={i.key} className="flex items-center gap-1 truncate text-[11px] text-slate-600">
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${i.dot}`} />
                          <span className="truncate">{i.title}</span>
                        </p>
                      ))}
                      {its.length > 3 && <p className="text-[11px] font-medium text-slate-400">+{its.length - 3} más</p>}
                    </div>
                  </button>
                )
              })}
            </div>
          </Card>
          <DayPanel date={selected} items={byDate(selected)} />
        </div>
      ) : (
        <Agenda items={items.filter((i) => i.date >= t && i.date <= addDays(t, 14))} />
      )}
    </div>
  )
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${dot}`} /> {label}
    </span>
  )
}

function DayPanel({ date, items }: { date: string; items: Item[] }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
        <h3 className="font-semibold text-slate-900">{shortDate(date)}</h3>
        <button onClick={() => openEventForm({ date })} className="text-sm font-medium text-[#18375d] hover:underline">
          + Evento
        </button>
      </div>
      {items.length === 0 ? <EmptyState icon="calendar" title="Día libre" /> : <ItemList items={items} />}
    </Card>
  )
}

function Agenda({ items }: { items: Item[] }) {
  const dates = [...new Set(items.map((i) => i.date))]
  if (dates.length === 0)
    return (
      <Card>
        <EmptyState icon="calendar" title="Nada en las próximas dos semanas" />
      </Card>
    )
  return (
    <div className="space-y-4">
      {dates.map((d) => (
        <Card key={d}>
          <p className="border-b border-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-800">{shortDate(d)}</p>
          <ItemList items={items.filter((i) => i.date === d)} />
        </Card>
      ))}
    </div>
  )
}

function ItemList({ items }: { items: Item[] }) {
  const KIND = { event: 'Evento', due: 'Vence', scheduled: 'Publicación' }
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((i) => (
        <li key={i.key}>
          <button onClick={i.onClick} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50">
            <span className="w-12 shrink-0 text-xs font-semibold text-slate-500">{i.time ?? '—'}</span>
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${i.dot}`} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-slate-800">{i.title}</span>
              <span className="text-xs text-slate-400">{KIND[i.kind]}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function EventFormHost() {
  const [state, close] = opener.useHost()
  return state ? <EventForm event={state.event} date={state.date} onClose={close} /> : null
}

function EventForm({ event, date, onClose }: { event?: CalEvent; date?: string; onClose: () => void }) {
  const { db, actions } = useApp()
  const [f, setF] = useState({
    title: event?.title ?? '',
    type: event?.type ?? ('reunion' as EventType),
    client_id: event?.client_id ?? '',
    starts_at: event ? toLocalInput(event.starts_at) : `${date ?? today()}T10:00`,
    ends_at: event ? toLocalInput(event.ends_at) : '',
    location: event?.location ?? '',
    notes: event?.notes ?? '',
  })
  const save = async () => {
    const data = {
      title: f.title.trim(),
      type: f.type,
      client_id: f.client_id || null,
      starts_at: fromLocalInput(f.starts_at)!,
      ends_at: fromLocalInput(f.ends_at),
      location: f.location.trim() || null,
      notes: f.notes.trim() || null,
    }
    if (event) await actions.updateEvent(event.id, data)
    else await actions.createEvent(data)
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={event ? 'Editar evento' : 'Nuevo evento'}
      footer={
        <>
          {event && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={async () => {
                await actions.deleteEvent(event.id)
                onClose()
              }}
            >
              Eliminar
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!f.title.trim() || !f.starts_at} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Título *">
            <Input autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Grabación testimonios" />
          </Field>
        </div>
        <Field label="Tipo">
          <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as EventType })}>
            {Object.entries(EVENT_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Cliente (opcional)">
          <Select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value })}>
            <option value="">—</option>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Empieza *">
          <Input type="datetime-local" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} />
        </Field>
        <Field label="Termina">
          <Input type="datetime-local" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Lugar / link">
            <Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="Zoom, clínica, estudio…" />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Notas">
            <Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
