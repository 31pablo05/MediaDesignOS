import { useMemo, useState } from 'react'
import TaskCard from '../components/tasks/TaskCard'
import { Avatar, Button, Card, EmptyState, Icon, PageHeader, Select } from '../components/ui'
import type { Member, Task } from '../lib/types'
import { useApp, WIP_LIMIT } from '../state/store'

const PRIORITY_ORDER = { alta: 0, media: 1, baja: 2 }
const byUrgency = (a: Task, b: Task) =>
  PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')

/**
 * Tablero del equipo: todas las tareas abiertas de los dos.
 * Las libres se toman, las del otro se piden. Máximo 3 "en trabajo" por persona.
 */
export default function Equipo() {
  const { db, members, userId, newTask, clientName } = useApp()
  const [client, setClient] = useState('')
  const [q, setQ] = useState('')
  const [over, setOver] = useState<string | null>(null)
  const { actions } = useApp()

  const open = useMemo(
    () =>
      db.tasks.filter(
        (t) =>
          t.stage !== 'aprobado' &&
          (client === '' || (client === '__md' ? !t.client_id : t.client_id === client)) &&
          (!q || t.title.toLowerCase().includes(q.toLowerCase()) || clientName(t.client_id).toLowerCase().includes(q.toLowerCase())),
      ),
    [db.tasks, client, q, clientName],
  )
  const free = open.filter((t) => !t.assignee_id).sort(byUrgency)
  const people = [...members].sort((a, b) => (a.id === userId ? -1 : b.id === userId ? 1 : 0))
  const requestsForMe = db.tasks.filter((t) => t.assignee_id === userId && t.requested_by && t.stage !== 'aprobado')

  const onDrop = (memberId: string | null, e: React.DragEvent) => {
    e.preventDefault()
    setOver(null)
    const task = db.tasks.find((t) => t.id === e.dataTransfer.getData('text/task-id'))
    if (!task) return
    if (memberId === null) {
      if (task.assignee_id === userId) actions.releaseTask(task)
      return
    }
    if (memberId === userId) actions.takeTask(task)
    else if (!task.assignee_id) actions.updateTask(task, { assignee_id: memberId })
  }

  return (
    <div>
      <PageHeader
        title="Tablero del equipo"
        icon="users"
        subtitle={`Todo lo que cargaron los dos. Tomá lo que vas a hacer: máximo ${WIP_LIMIT} en trabajo por persona.`}
        actions={
          <Button onClick={() => newTask({ assignee_id: null })}>
            <Icon name="plus" size={16} /> Nueva tarea libre
          </Button>
        }
      />

      {requestsForMe.length > 0 && <Requests tasks={requestsForMe} />}

      <div className="mb-4 flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tarea o cliente…" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-cyan-400 sm:w-64" />
        <Select value={client} onChange={(e) => setClient(e.target.value)} className="sm:w-60">
          <option value="">Todos los clientes</option>
          <option value="__md">MediaDesign (interno)</option>
          {db.clients
            .filter((c) => c.status !== 'finalizado')
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Select>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section
          onDragOver={(e) => {
            e.preventDefault()
            setOver('free')
          }}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => onDrop(null, e)}
          className={`rounded-2xl border-2 border-dashed bg-white/60 p-3 ${over === 'free' ? 'border-cyan-300' : 'border-slate-200'}`}
        >
          <header className="mb-3 flex items-center justify-between px-1">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-cyan-50 text-cyan-700">
                <Icon name="inbox" size={16} />
              </span>
              Para tomar
              <span className="rounded-full bg-cyan-100 px-2 text-xs font-semibold text-cyan-800">{free.length}</span>
            </h2>
          </header>
          <div className="flex flex-col gap-2.5">
            {free.length === 0 && <EmptyState icon="check" title="No hay tareas libres" text="Todo lo cargado ya tiene responsable." />}
            {free.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                draggable
                footer={
                  <Button size="sm" onClick={() => actions.takeTask(t)}>
                    <Icon name="plus" size={14} /> Tomar
                  </Button>
                }
              />
            ))}
          </div>
        </section>

        {people.map((m) => (
          <PersonColumn key={m.id} member={m} tasks={open.filter((t) => t.assignee_id === m.id)} over={over === m.id} setOver={setOver} onDrop={onDrop} />
        ))}
      </div>
    </div>
  )
}

function Requests({ tasks }: { tasks: Task[] }) {
  const { member, actions, openTask } = useApp()
  return (
    <Card className="mb-5 border-fuchsia-200 bg-fuchsia-50/60 p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-fuchsia-900">
        <Icon name="bell" size={16} /> Te piden ayuda con estas tareas
      </p>
      <div className="space-y-2">
        {tasks.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-white px-3 py-2.5">
            <Avatar member={member(t.requested_by)} size={28} />
            <button onClick={() => openTask(t.id)} className="min-w-0 flex-1 text-left text-sm">
              <b>{member(t.requested_by)?.name}</b> quiere tomar <span className="font-medium text-slate-900">“{t.title}”</span>
            </button>
            <Button size="sm" variant="success" onClick={() => actions.respondRequest(t, true)}>
              Pasársela
            </Button>
            <Button size="sm" variant="secondary" onClick={() => actions.respondRequest(t, false)}>
              Me la quedo
            </Button>
          </div>
        ))}
      </div>
    </Card>
  )
}

export function WipMeter({ count, compact }: { count: number; compact?: boolean }) {
  const tone = count >= WIP_LIMIT ? 'bg-rose-500' : count === WIP_LIMIT - 1 ? 'bg-amber-400' : 'bg-emerald-500'
  return (
    <div className={`flex items-center gap-2 ${compact ? '' : 'text-xs'}`}>
      <div className="flex gap-1">
        {Array.from({ length: WIP_LIMIT }, (_, i) => (
          <span key={i} className={`h-2 w-5 rounded-full ${i < count ? tone : 'bg-slate-200'}`} />
        ))}
      </div>
      <span className={`text-xs font-semibold ${count >= WIP_LIMIT ? 'text-rose-600' : 'text-slate-500'}`}>
        {count}/{WIP_LIMIT} en trabajo
      </span>
    </div>
  )
}

function PersonColumn({
  member,
  tasks,
  over,
  setOver,
  onDrop,
}: {
  member: Member
  tasks: Task[]
  over: boolean
  setOver: (v: string | null) => void
  onDrop: (memberId: string | null, e: React.DragEvent) => void
}) {
  const { userId, online, actions, member: getMember } = useApp()
  const isMe = member.id === userId
  const working = tasks.filter((t) => t.stage === 'en_trabajo').sort(byUrgency)
  const pending = tasks.filter((t) => t.stage === 'pendiente').sort(byUrgency)
  const review = tasks.filter((t) => t.stage === 'revision')

  const footer = (t: Task) => {
    if (isMe) {
      return (
        <>
          {t.requested_by && (
            <span className="flex flex-1 items-center gap-1.5 text-xs text-fuchsia-700">
              <Icon name="bell" size={13} /> {getMember(t.requested_by)?.name} te la pide
            </span>
          )}
          {t.requested_by ? (
            <>
              <Button size="sm" variant="success" onClick={() => actions.respondRequest(t, true)}>
                Pasar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => actions.respondRequest(t, false)}>
                No
              </Button>
            </>
          ) : (
            <>
              {t.stage === 'pendiente' && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={working.length >= WIP_LIMIT}
                  title={working.length >= WIP_LIMIT ? `Ya tenés ${WIP_LIMIT} en trabajo` : 'Pasarla a En trabajo'}
                  onClick={() => actions.moveTask(t, 'en_trabajo')}
                >
                  Empezar
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => actions.releaseTask(t)} title="Devolver al tablero para que la tome otro">
                Liberar
              </Button>
            </>
          )}
        </>
      )
    }
    if (t.stage === 'revision') return null
    if (t.requested_by === userId)
      return (
        <>
          <span className="flex-1 text-xs text-fuchsia-700">Se la pediste</span>
          <Button size="sm" variant="ghost" onClick={() => actions.cancelRequest(t)}>
            Cancelar
          </Button>
        </>
      )
    if (t.requested_by) return <span className="text-xs text-slate-400">Ya tiene un pedido pendiente</span>
    return (
      <Button size="sm" variant="secondary" onClick={() => actions.requestTask(t)}>
        <Icon name="send" size={13} /> Pedir para ayudar
      </Button>
    )
  }

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault()
        setOver(member.id)
      }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => onDrop(member.id, e)}
      className={`rounded-2xl bg-slate-100/70 p-3 ${over ? 'ring-2 ring-cyan-300' : ''} ${isMe ? 'bg-[#18375d]/[0.06]' : ''}`}
    >
      <header className="mb-3 rounded-xl bg-white px-3 py-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Avatar member={member} size={40} />
            {online.includes(member.id) && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">
              {member.name} {isMe && <span className="text-xs font-normal text-slate-400">(vos)</span>}
            </p>
            <p className="text-xs text-slate-500">
              {pending.length} pendiente(s) · {review.length} en revisión
            </p>
          </div>
        </div>
        <div className="mt-2.5">
          <WipMeter count={working.length} />
        </div>
      </header>

      <Group title="En trabajo" tasks={working} footer={footer} empty={isMe ? 'Tomá una tarea de "Para tomar".' : 'No está trabajando en nada ahora.'} />
      <Group title="Pendientes" tasks={pending} footer={footer} />
      <Group title="En revisión" tasks={review} footer={footer} />
    </section>
  )
}

function Group({ title, tasks, footer, empty }: { title: string; tasks: Task[]; footer: (t: Task) => React.ReactNode; empty?: string }) {
  if (tasks.length === 0 && !empty) return null
  return (
    <div className="mb-3">
      <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {title} <span className="text-slate-400">{tasks.length}</span>
      </p>
      <div className="flex flex-col gap-2.5">
        {tasks.length === 0 && empty && <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-400">{empty}</p>}
        {tasks.map((t) => (
          <TaskCard key={t.id} task={t} draggable footer={footer(t)} />
        ))}
      </div>
    </div>
  )
}
