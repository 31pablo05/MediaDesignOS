import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Button, Card, EmptyState, Field, Icon, Input, Modal, PageHeader, Select, Textarea } from '../components/ui'
import { CLIENT_STATUS_LABEL, CLIENT_STATUS_STYLE } from '../lib/labels'
import { createOpener } from '../lib/opener'
import type { Client, ClientStatus } from '../lib/types'
import { useApp } from '../state/store'
import { ClientLogo } from './Inicio'

const opener = createOpener<{ client?: Client }>()
export const openClientForm = (client?: Client) => opener.open({ client })

export default function Clientes() {
  const { db } = useApp()
  const [status, setStatus] = useState<ClientStatus | 'todos'>('activo')
  const [q, setQ] = useState('')
  const list = db.clients
    .filter((c) => (status === 'todos' || c.status === status) && c.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <div>
      <PageHeader
        title="Clientes"
        icon="users"
        subtitle="Cada cliente tiene su ficha, su pizarra de tareas, proyectos, enlaces y cobros."
        actions={
          <Button onClick={() => openClientForm()}>
            <Icon name="plus" size={16} /> Agregar cliente
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['activo', 'pausado', 'finalizado', 'todos'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${status === s ? 'bg-[#18375d] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {s === 'todos' ? 'Todos' : CLIENT_STATUS_LABEL[s]}
            <span className="ml-1.5 opacity-60">{s === 'todos' ? db.clients.length : db.clients.filter((c) => c.status === s).length}</span>
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente…" className="ml-auto w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-cyan-400 sm:w-64" />
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState icon="users" title="No hay clientes acá" action={<Button onClick={() => openClientForm()}>Agregar cliente</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const open = db.tasks.filter((t) => t.client_id === c.id && t.stage !== 'aprobado')
            const review = open.filter((t) => t.stage === 'revision').length
            const blocked = open.filter((t) => t.blocked).length
            const projects = db.projects.filter((p) => p.client_id === c.id && p.status === 'activo').length
            return (
              <Link key={c.id} to={`/clientes/${c.id}`} className="group rounded-2xl border border-slate-200/80 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="flex items-start gap-3">
                  <ClientLogo name={c.name} size={46} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{c.name}</p>
                    <p className="truncate text-sm text-slate-500">{c.service || 'Sin servicio cargado'}</p>
                  </div>
                  <Badge className={CLIENT_STATUS_STYLE[c.status]}>{CLIENT_STATUS_LABEL[c.status]}</Badge>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <Stat n={open.length} label="abiertas" />
                  <Stat n={review} label="en revisión" tone={review ? 'text-amber-600' : undefined} />
                  <Stat n={blocked} label="bloqueadas" tone={blocked ? 'text-rose-600' : undefined} />
                </div>
                <p className="mt-3 text-xs text-slate-400">{projects} proyecto(s) activo(s)</p>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Stat({ n, label, tone }: { n: number; label: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 py-2">
      <p className={`text-lg font-bold ${tone ?? 'text-slate-800'}`}>{n}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  )
}

export function ClientFormHost() {
  const [state, close] = opener.useHost()
  return state ? <ClientForm client={state.client} onClose={close} /> : null
}

function ClientForm({ client, onClose }: { client?: Client; onClose: () => void }) {
  const { actions } = useApp()
  const navigate = useNavigate()
  const [f, setF] = useState<Partial<Client>>({ status: 'activo' })
  useEffect(() => setF(client ?? { status: 'activo' }), [client])
  const set = (k: keyof Client, v: string) => setF((s) => ({ ...s, [k]: v || null }))

  const save = async () => {
    if (!f.name?.trim()) return
    const { id, workspace_id, created_at, ...data } = f as Client
    void workspace_id
    void created_at
    if (client && id) await actions.updateClient(id, { ...data, name: f.name.trim() })
    else await actions.createClient({ ...data, name: f.name.trim() })
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={client ? 'Editar cliente' : 'Nuevo cliente'}
      wide
      footer={
        <>
          {client && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={async () => {
                if (!confirm(`¿Eliminar "${client.name}"? No se puede deshacer.`)) return
                if (await actions.deleteClient(client)) {
                  onClose()
                  navigate('/clientes')
                }
              }}
            >
              Eliminar
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!f.name?.trim()} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nombre *">
            <Input autoFocus value={f.name ?? ''} onChange={(e) => set('name', e.target.value)} />
          </Field>
        </div>
        <Field label="Servicio contratado">
          <Input value={f.service ?? ''} onChange={(e) => set('service', e.target.value)} placeholder="Redes, Web, Branding…" />
        </Field>
        <Field label="Estado">
          <Select value={f.status} onChange={(e) => set('status', e.target.value)}>
            <option value="activo">Activo</option>
            <option value="pausado">Pausado</option>
            <option value="finalizado">Finalizado</option>
          </Select>
        </Field>
        <Field label="Contacto principal">
          <Input value={f.contact_name ?? ''} onChange={(e) => set('contact_name', e.target.value)} />
        </Field>
        <Field label="Teléfono / WhatsApp">
          <Input value={f.phone ?? ''} onChange={(e) => set('phone', e.target.value)} />
        </Field>
        <Field label="Email">
          <Input type="email" value={f.email ?? ''} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field label="Instagram">
          <Input value={f.instagram ?? ''} onChange={(e) => set('instagram', e.target.value)} placeholder="@cuenta" />
        </Field>
        <Field label="Sitio web">
          <Input value={f.website ?? ''} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
        </Field>
        <Field label="Dirección">
          <Input value={f.address ?? ''} onChange={(e) => set('address', e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Notas">
            <Textarea value={f.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Días de publicación, quién aprueba, preferencias…" />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
