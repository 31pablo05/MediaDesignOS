import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import KanbanBoard from '../components/kanban/KanbanBoard'
import { TaskRow } from '../components/tasks/TaskCard'
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, Field, Icon, Input, Modal, Select, Tabs, Textarea } from '../components/ui'
import { relativeTime, shortDate } from '../lib/dates'
import { CLIENT_STATUS_LABEL, CLIENT_STATUS_STYLE } from '../lib/labels'
import type { Client, ClientStatus, Project } from '../lib/types'
import { useApp } from '../state/store'
import { openClientForm } from './Clientes'
import { PaymentForm, PaymentsTable } from './Cobros'
import { ClientLogo } from './Inicio'
import { ClientProfitCard } from '../components/ClientProfit'

type Tab = 'resumen' | 'pizarra' | 'proyectos' | 'enlaces' | 'cobros' | 'actividad'

export default function ClienteDetalle() {
  const { id } = useParams()
  const { db } = useApp()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'resumen'
  const client = db.clients.find((c) => c.id === id)

  if (!client) {
    return (
      <Card>
        <EmptyState icon="users" title="Cliente no encontrado" action={<Link to="/clientes" className="text-sm font-medium text-[#18375d]">← Volver a clientes</Link>} />
      </Card>
    )
  }

  const tasks = db.tasks.filter((t) => t.client_id === client.id)
  const openTasks = tasks.filter((t) => t.stage !== 'aprobado')

  return (
    <div>
      <Link to="/clientes" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <Icon name="chevronLeft" size={16} /> Clientes
      </Link>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <ClientLogo name={client.name} size={56} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">{client.name}</h1>
          <p className="text-sm text-slate-500">{client.service || 'Sin servicio cargado'}</p>
        </div>
        <Badge className={`${CLIENT_STATUS_STYLE[client.status]} text-sm`}>{CLIENT_STATUS_LABEL[client.status]}</Badge>
        <Button variant="secondary" onClick={() => openClientForm(client)}>
          <Icon name="edit" size={15} /> Editar
        </Button>
      </div>

      <div className="mb-5">
        <Tabs
          value={tab}
          onChange={(v) => setParams({ tab: v })}
          items={[
            { value: 'resumen', label: 'Resumen' },
            { value: 'pizarra', label: 'Pizarra', count: tasks.filter((t) => t.area === 'client_work' && t.stage !== 'aprobado').length },
            { value: 'proyectos', label: 'Proyectos', count: db.projects.filter((p) => p.client_id === client.id).length },
            { value: 'enlaces', label: 'Enlaces y notas' },
            { value: 'cobros', label: 'Cobros' },
            { value: 'actividad', label: 'Actividad' },
          ]}
        />
      </div>

      {tab === 'resumen' && <Resumen client={client} openTasks={openTasks.length} />}
      {tab === 'pizarra' && <Pizarra client={client} />}
      {tab === 'proyectos' && <Proyectos client={client} />}
      {tab === 'enlaces' && <Enlaces client={client} />}
      {tab === 'cobros' && <ClientCobros client={client} />}
      {tab === 'actividad' && <Actividad client={client} />}
    </div>
  )
}

function Resumen({ client, openTasks }: { client: Client; openTasks: number }) {
  const { db } = useApp()
  const tasks = db.tasks.filter((t) => t.client_id === client.id && t.stage !== 'aprobado')
  const upcoming = tasks.filter((t) => t.due_date).sort((a, b) => a.due_date!.localeCompare(b.due_date!)).slice(0, 6)
  const admin = tasks.filter((t) => t.area !== 'client_work')
  const pending = db.payments.filter((p) => p.client_id === client.id && p.status === 'pending')
  const projects = db.projects.filter((p) => p.client_id === client.id && p.status === 'activo')

  const info: [string, string | null | undefined, string?][] = [
    ['Contacto', client.contact_name],
    ['Teléfono / WhatsApp', client.phone, client.phone ? `https://wa.me/${client.phone.replace(/\D/g, '')}` : undefined],
    ['Email', client.email, client.email ? `mailto:${client.email}` : undefined],
    ['Instagram', client.instagram, client.instagram ? `https://instagram.com/${client.instagram.replace('@', '')}` : undefined],
    ['Sitio web', client.website, client.website ?? undefined],
    ['Dirección', client.address],
  ]

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <div className="grid grid-cols-3 gap-3">
          <MiniStat label="Tareas abiertas" value={openTasks} />
          <MiniStat label="Proyectos activos" value={projects.length} />
          <MiniStat label="Cobros pendientes" value={pending.length} tone={pending.length ? 'text-amber-600' : undefined} />
        </div>
        <ClientProfitCard client={client} />
        <Card>
          <CardHeader title="Próximas entregas" icon="calendar" />
          {upcoming.length ? <div className="divide-y divide-slate-100">{upcoming.map((t) => <TaskRow key={t.id} task={t} />)}</div> : <EmptyState icon="calendar" title="Sin entregas con fecha" />}
        </Card>
        {admin.length > 0 && (
          <Card>
            <CardHeader title="Administración y ventas relacionadas" icon="diamond" />
            <p className="px-5 pt-3 text-xs text-slate-400">Viven en la pizarra MediaDesign, pero están vinculadas a este cliente.</p>
            <div className="divide-y divide-slate-100">{admin.map((t) => <TaskRow key={t.id} task={t} />)}</div>
          </Card>
        )}
      </div>
      <Card>
        <CardHeader title="Información" icon="users" />
        <dl className="divide-y divide-slate-100">
          {info.map(([label, value, href]) => (
            <div key={label} className="px-5 py-3">
              <dt className="text-xs text-slate-400">{label}</dt>
              <dd className="text-sm text-slate-800">
                {value ? (
                  href ? (
                    <a href={href} target="_blank" rel="noreferrer" className="text-[#18375d] hover:underline">
                      {value}
                    </a>
                  ) : (
                    value
                  )
                ) : (
                  <span className="text-slate-300">—</span>
                )}
              </dd>
            </div>
          ))}
          {client.notes && (
            <div className="px-5 py-3">
              <dt className="text-xs text-slate-400">Notas</dt>
              <dd className="whitespace-pre-wrap text-sm text-slate-700">{client.notes}</dd>
            </div>
          )}
        </dl>
      </Card>
    </div>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <p className={`text-2xl font-bold ${tone ?? 'text-slate-900'}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  )
}

function Pizarra({ client }: { client: Client }) {
  const { db } = useApp()
  const [project, setProject] = useState('')
  const projects = db.projects.filter((p) => p.client_id === client.id)
  const tasks = db.tasks.filter((t) => t.client_id === client.id && t.area === 'client_work' && (!project || t.project_id === project))
  return (
    <div>
      {projects.length > 0 && (
        <div className="mb-3 max-w-xs">
          <Select value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">Todos los proyectos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      <KanbanBoard tasks={tasks} showClient={false} newDefaults={{ client_id: client.id, project_id: project || null, area: 'client_work' }} />
    </div>
  )
}

function Proyectos({ client }: { client: Client }) {
  const { db, actions } = useApp()
  const [editing, setEditing] = useState<Partial<Project> | null>(null)
  const projects = db.projects.filter((p) => p.client_id === client.id)

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setEditing({ client_id: client.id, status: 'activo' })}>
          <Icon name="plus" size={16} /> Nuevo proyecto
        </Button>
      </div>
      {projects.length === 0 ? (
        <Card>
          <EmptyState icon="folder" title="Sin proyectos" text="Un proyecto agrupa tareas: “Gestión de redes del mes”, “Nueva web institucional”…" />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const tasks = db.tasks.filter((t) => t.project_id === p.id)
            const done = tasks.filter((t) => t.stage === 'aprobado').length
            const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
            return (
              <Card key={p.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    {p.description && <p className="text-sm text-slate-500">{p.description}</p>}
                  </div>
                  <Badge className={CLIENT_STATUS_STYLE[p.status]}>{p.status === 'activo' ? 'En curso' : CLIENT_STATUS_LABEL[p.status]}</Badge>
                </div>
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-slate-500">
                    <span>
                      {done} de {tasks.length} tareas completas
                    </span>
                    <span className="font-semibold text-slate-700">{pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-[#18375d]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>{p.due_date ? `Entrega: ${shortDate(p.due_date)}` : 'Sin fecha de entrega'}</span>
                  <button onClick={() => setEditing(p)} className="font-medium text-[#18375d] hover:underline">
                    Editar
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {editing && (
        <ProjectForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (editing.id) await actions.updateProject(editing.id, data)
            else await actions.createProject({ ...data, client_id: client.id })
            setEditing(null)
          }}
          onDelete={
            editing.id
              ? async () => {
                  if (!confirm('¿Eliminar este proyecto? Las tareas quedan en el cliente, sin proyecto.')) return
                  await actions.deleteProject(editing as Project)
                  setEditing(null)
                }
              : undefined
          }
        />
      )}
    </div>
  )
}

function ProjectForm({ initial, onClose, onSave, onDelete }: { initial: Partial<Project>; onClose: () => void; onSave: (p: Partial<Project>) => void; onDelete?: () => void }) {
  const [f, setF] = useState({
    name: initial.name ?? '',
    description: initial.description ?? '',
    status: initial.status ?? 'activo',
    start_date: initial.start_date ?? '',
    due_date: initial.due_date ?? '',
  })
  return (
    <Modal
      open
      onClose={onClose}
      title={initial.id ? 'Editar proyecto' : 'Nuevo proyecto'}
      footer={
        <>
          {onDelete && (
            <Button variant="danger" className="mr-auto" onClick={onDelete}>
              Eliminar
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!f.name.trim()}
            onClick={() =>
              onSave({ name: f.name.trim(), description: f.description || null, status: f.status as ClientStatus, start_date: f.start_date || null, due_date: f.due_date || null })
            }
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nombre *">
            <Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Gestión de redes — diciembre" />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Descripción">
            <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
        </div>
        <Field label="Inicio">
          <Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} />
        </Field>
        <Field label="Entrega">
          <Input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
        </Field>
        <Field label="Estado">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ClientStatus })}>
            <option value="activo">En curso</option>
            <option value="pausado">Pausado</option>
            <option value="finalizado">Finalizado</option>
          </Select>
        </Field>
      </div>
    </Modal>
  )
}

function Enlaces({ client }: { client: Client }) {
  const { actions } = useApp()
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [notes, setNotes] = useState(client.notes ?? '')
  const links = client.links ?? []

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Enlaces y recursos" icon="link" />
        <div className="space-y-2 p-5">
          {links.length === 0 && <p className="text-sm text-slate-400">Guardá acá Drive, Canva, manual de marca, Instagram… (nunca contraseñas).</p>}
          {links.map((l, i) => (
            <div key={i} className="group flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
              <Icon name="external" size={16} className="text-cyan-600" />
              <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800 hover:underline">
                {l.label}
              </a>
              <button onClick={() => actions.updateClient(client.id, { links: links.filter((_, j) => j !== i) })} className="text-slate-300 opacity-0 hover:text-rose-500 group-hover:opacity-100">
                <Icon name="x" size={15} />
              </button>
            </div>
          ))}
          <div className="grid gap-2 pt-2 sm:grid-cols-[1fr_1.4fr_auto]">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nombre (Drive, Canva…)" />
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
            <Button
              disabled={!label.trim() || !url.trim()}
              onClick={() => {
                const u = url.trim()
                actions.updateClient(client.id, { links: [...links, { label: label.trim(), url: /^https?:\/\//.test(u) ? u : `https://${u}` }] })
                setLabel('')
                setUrl('')
              }}
            >
              Agregar
            </Button>
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader title="Notas del cliente" icon="edit" />
        <div className="p-5">
          <Textarea rows={10} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (client.notes ?? '') && actions.updateClient(client.id, { notes })} placeholder="Días de publicación, quién aprueba, tono, preferencias…" />
          <p className="mt-2 text-xs text-slate-400">Se guarda solo al salir del campo.</p>
        </div>
      </Card>
    </div>
  )
}

function ClientCobros({ client }: { client: Client }) {
  const { db } = useApp()
  const [open, setOpen] = useState(false)
  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Icon name="plus" size={16} /> Nuevo cobro
        </Button>
      </div>
      <PaymentsTable payments={db.payments.filter((p) => p.client_id === client.id)} hideClient />
      {open && <PaymentForm clientId={client.id} onClose={() => setOpen(false)} />}
    </div>
  )
}

function Actividad({ client }: { client: Client }) {
  const { db, member, openTask } = useApp()
  const taskIds = new Set(db.tasks.filter((t) => t.client_id === client.id).map((t) => t.id))
  const items = db.activity_log.filter((a) => taskIds.has(a.entity_id) || a.entity_id === client.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  return (
    <Card>
      {items.length === 0 ? (
        <EmptyState icon="clock" title="Sin actividad todavía" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((a) => (
            <li key={a.id}>
              <button onClick={() => taskIds.has(a.entity_id) && openTask(a.entity_id)} className="flex w-full gap-3 px-5 py-3 text-left hover:bg-slate-50">
                <Avatar member={member(a.user_id)} size={30} />
                <span className="text-sm">
                  <b>{member(a.user_id)?.name ?? 'El cliente'}</b> {a.user_id ? a.action : a.action.replace(/^el cliente /, '')} <span className="text-slate-600">“{String(a.metadata?.title ?? '')}”</span>
                  <span className="block text-xs text-slate-400">{relativeTime(a.created_at)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
