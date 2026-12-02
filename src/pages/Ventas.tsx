import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TaskRow } from '../components/tasks/TaskCard'
import { Avatar, Badge, Button, Field, Icon, Input, Modal, PageHeader, Select, Textarea } from '../components/ui'
import { daysFromToday, money, shortDate } from '../lib/dates'
import { DEAL_LABEL, DEAL_STAGES, DEAL_STYLE } from '../lib/labels'
import { createOpener } from '../lib/opener'
import type { Deal, DealStatus } from '../lib/types'
import { useApp } from '../state/store'

const formOpener = createOpener<{ deal?: Deal }>()
export const openDealForm = (deal?: Deal) => formOpener.open({ deal })

export default function Ventas() {
  const { db, actions } = useApp()
  const [over, setOver] = useState<DealStatus | null>(null)
  const [detail, setDetail] = useState<string | null>(null)
  const [winning, setWinning] = useState<Deal | null>(null)
  const [losing, setLosing] = useState<Deal | null>(null)
  const open = db.deals.filter((d) => !['ganada', 'perdida'].includes(d.status))
  const total = open.reduce((a, d) => a + Number(d.estimated_value ?? 0), 0)

  const move = (deal: Deal, status: DealStatus) => {
    if (deal.status === status) return
    if (status === 'ganada') return setWinning(deal)
    if (status === 'perdida') return setLosing(deal)
    actions.updateDeal(deal.id, { status })
  }

  const detailDeal = db.deals.find((d) => d.id === detail)

  return (
    <div>
      <PageHeader
        title="Ventas"
        icon="deal"
        subtitle={`${open.length} oportunidades abiertas · ${money(total)} en juego`}
        actions={
          <Button onClick={() => openDealForm()}>
            <Icon name="plus" size={16} /> Nueva oportunidad
          </Button>
        }
      />
      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 2xl:grid 2xl:grid-cols-5 2xl:overflow-visible">
        {DEAL_STAGES.map((stage) => {
          const deals = db.deals.filter((d) => d.status === stage)
          return (
            <section
              key={stage}
              onDragOver={(e) => {
                e.preventDefault()
                setOver(stage)
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault()
                setOver(null)
                const deal = db.deals.find((d) => d.id === e.dataTransfer.getData('text/deal-id'))
                if (deal) move(deal, stage)
              }}
              className={`flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col rounded-2xl bg-slate-100/70 p-3 sm:w-[270px] 2xl:w-auto 2xl:max-w-none ${over === stage ? 'ring-2 ring-cyan-300' : ''}`}
            >
              <h3 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold text-slate-800">
                <Badge className={DEAL_STYLE[stage]}>{DEAL_LABEL[stage]}</Badge>
                <span className="text-xs text-slate-400">{deals.length}</span>
              </h3>
              <div className="flex min-h-24 flex-col gap-2.5">
                {deals.map((d) => (
                  <DealCard key={d.id} deal={d} onOpen={() => setDetail(d.id)} />
                ))}
              </div>
            </section>
          )
        })}
      </div>

      {detailDeal && <DealDetail deal={detailDeal} onClose={() => setDetail(null)} onMove={(s) => move(detailDeal, s)} />}
      {winning && <WinModal deal={winning} onClose={() => setWinning(null)} />}
      {losing && <LoseModal deal={losing} onClose={() => setLosing(null)} />}
    </div>
  )
}

function DealCard({ deal, onOpen }: { deal: Deal; onOpen: () => void }) {
  const { member } = useApp()
  const late = deal.next_action_date && !['ganada', 'perdida'].includes(deal.status) ? daysFromToday(deal.next_action_date) : null
  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/deal-id', deal.id)}
      onClick={onOpen}
      className="cursor-pointer rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition hover:shadow-md"
    >
      <p className="text-sm font-semibold text-slate-900">{deal.name}</p>
      <p className="text-xs text-slate-500">{deal.service}</p>
      <p className="mt-2 text-base font-bold text-slate-900">{money(deal.estimated_value)}</p>
      {deal.next_action && !['ganada', 'perdida'].includes(deal.status) && (
        <p className={`mt-2 flex items-center gap-1 rounded-lg px-2 py-1 text-xs ${late !== null && late < 0 ? 'bg-rose-50 text-rose-700' : late !== null && late <= 1 ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-600'}`}>
          <Icon name="clock" size={12} /> {deal.next_action} {deal.next_action_date && `· ${shortDate(deal.next_action_date)}`}
        </p>
      )}
      <div className="mt-2 flex justify-end">
        <Avatar member={member(deal.owner_id)} size={22} />
      </div>
    </article>
  )
}

function DealDetail({ deal, onClose, onMove }: { deal: Deal; onClose: () => void; onMove: (s: DealStatus) => void }) {
  const { db, newTask, member, actions } = useApp()
  const tasks = db.tasks.filter((t) => t.deal_id === deal.id)
  return (
    <Modal open onClose={onClose} title={deal.name} wide>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={DEAL_STYLE[deal.status]}>{DEAL_LABEL[deal.status]}</Badge>
          <span className="text-lg font-bold text-slate-900">{money(deal.estimated_value)}</span>
          <span className="text-sm text-slate-500">· {deal.service}</span>
          <span className="ml-auto flex items-center gap-2 text-sm text-slate-600">
            <Avatar member={member(deal.owner_id)} size={24} /> {member(deal.owner_id)?.name}
          </span>
        </div>
        {deal.next_action && (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm">
            <b>Próxima acción:</b> {deal.next_action} {deal.next_action_date && `— ${shortDate(deal.next_action_date)}`}
          </p>
        )}
        {deal.notes && <p className="whitespace-pre-wrap text-sm text-slate-600">{deal.notes}</p>}
        {deal.lost_reason && <p className="text-sm text-rose-700">Motivo de pérdida: {deal.lost_reason}</p>}
        {deal.client_id && (
          <Link to={`/clientes/${deal.client_id}`} onClick={onClose} className="inline-flex text-sm font-medium text-[#18375d] hover:underline">
            Ver ficha del cliente →
          </Link>
        )}

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Mover a</p>
          <div className="flex flex-wrap gap-2">
            {DEAL_STAGES.filter((s) => s !== deal.status).map((s) => (
              <button key={s} onClick={() => onMove(s)} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${DEAL_STYLE[s]} hover:opacity-80`}>
                {s === 'ganada' ? '🎉 Ganada' : DEAL_LABEL[s]}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-800">Tareas relacionadas ({tasks.length})</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                onClose()
                newTask({ deal_id: deal.id, area: 'sales', client_id: deal.client_id ?? null, type: 'propuesta_redes', title: `Preparar propuesta ${deal.name}` })
              }}
            >
              <Icon name="plus" size={14} /> Crear tarea
            </Button>
          </div>
          {tasks.length === 0 ? <p className="px-4 py-4 text-sm text-slate-400">Ej: “Preparar propuesta comercial”. Aparece en la pizarra MediaDesign.</p> : <div className="divide-y divide-slate-100">{tasks.map((t) => <TaskRow key={t.id} task={t} />)}</div>}
        </div>

        <div className="flex justify-between gap-2">
          <Button
            variant="danger"
            onClick={async () => {
              if (!confirm(`¿Eliminar la oportunidad "${deal.name}"? Sus tareas quedan en la pizarra MediaDesign.`)) return
              await actions.deleteDeal(deal)
              onClose()
            }}
          >
            <Icon name="trash" size={15} /> Eliminar
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              onClose()
              openDealForm(deal)
            }}
          >
            <Icon name="edit" size={15} /> Editar oportunidad
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function WinModal({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const { actions } = useApp()
  const [name, setName] = useState(deal.service ? `${deal.service} — inicio` : 'Proyecto inicial')
  return (
    <Modal
      open
      onClose={onClose}
      title="🎉 ¡Venta ganada!"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="success"
            onClick={async () => {
              await actions.winDeal(deal, name.trim())
              onClose()
            }}
          >
            Crear cliente y proyecto
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-slate-600">
        Se crea <b>{deal.company || deal.name}</b> como cliente activo, con un proyecto inicial. Las tareas previas de esta oportunidad pasan a la ficha del cliente.
      </p>
      <Field label="Nombre del proyecto inicial">
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
    </Modal>
  )
}

function LoseModal({ deal, onClose }: { deal: Deal; onClose: () => void }) {
  const { actions } = useApp()
  const [reason, setReason] = useState('')
  return (
    <Modal
      open
      onClose={onClose}
      title="Marcar como perdida"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await actions.updateDeal(deal.id, { status: 'perdida', lost_reason: reason.trim() || null })
              onClose()
            }}
          >
            Marcar perdida
          </Button>
        </>
      }
    >
      <Field label="Motivo (opcional)">
        <Input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Precio, eligió a otro, no respondió…" />
      </Field>
    </Modal>
  )
}

export function DealFormHost() {
  const [state, close] = formOpener.useHost()
  return state ? <DealForm deal={state.deal} onClose={close} /> : null
}

function DealForm({ deal, onClose }: { deal?: Deal; onClose: () => void }) {
  const { actions, members, userId } = useApp()
  const [f, setF] = useState({
    name: deal?.name ?? '',
    company: deal?.company ?? '',
    service: deal?.service ?? '',
    estimated_value: deal?.estimated_value?.toString() ?? '',
    owner_id: deal?.owner_id ?? userId,
    next_action: deal?.next_action ?? '',
    next_action_date: deal?.next_action_date ?? '',
    notes: deal?.notes ?? '',
  })
  const save = async () => {
    const data = {
      name: f.name.trim(),
      company: f.company.trim() || null,
      service: f.service.trim() || null,
      estimated_value: f.estimated_value ? Number(f.estimated_value) : null,
      owner_id: f.owner_id || null,
      next_action: f.next_action.trim() || null,
      next_action_date: f.next_action_date || null,
      notes: f.notes.trim() || null,
    }
    if (deal) await actions.updateDeal(deal.id, data)
    else await actions.createDeal(data)
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={deal ? 'Editar oportunidad' : 'Nueva oportunidad'}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!f.name.trim()} onClick={save}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre *">
          <Input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Veterinaria Patitas" />
        </Field>
        <Field label="Empresa">
          <Input value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
        </Field>
        <Field label="Servicio">
          <Input value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })} placeholder="Redes, Web + Branding…" />
        </Field>
        <Field label="Monto estimado (ARS)">
          <Input type="number" min="0" value={f.estimated_value} onChange={(e) => setF({ ...f, estimated_value: e.target.value })} />
        </Field>
        <Field label="Responsable">
          <Select value={f.owner_id ?? ''} onChange={(e) => setF({ ...f, owner_id: e.target.value })}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <div />
        <Field label="Próxima acción" hint="Para no perder el seguimiento">
          <Input value={f.next_action} onChange={(e) => setF({ ...f, next_action: e.target.value })} placeholder="Llamar, mandar propuesta…" />
        </Field>
        <Field label="Fecha de la próxima acción">
          <Input type="date" value={f.next_action_date} onChange={(e) => setF({ ...f, next_action_date: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Notas">
            <Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
