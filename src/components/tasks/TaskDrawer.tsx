import { useEffect, useState } from 'react'
import { fromLocalInput, localDay, relativeTime, shortDate, timeOf, toLocalInput } from '../../lib/dates'
import { AREA_LABEL, BLOCK_REASONS, LINK_LABEL, outputLabel, STAGE_LABEL, STAGE_STYLE, STAGES, stageLabel, TYPE_LABEL } from '../../lib/labels'
import type { Area, LinkType, OutputStatus, Priority, Stage, Task, TaskType } from '../../lib/types'
import { useApp } from '../../state/store'
import { Avatar, Badge, Button, Drawer, Icon, Input, Modal, Select, Textarea } from '../ui'
import { PiecesPanel } from './Pieces'
import { TimePanel } from './TimePanel'
import { ClientApprovalPanel } from './ClientApproval'
import { openAssistant } from '../assistant/Assistant'
import { nudgeState } from '../../lib/nudge'

export default function TaskDrawer() {
  const { openTaskId, openTask, db } = useApp()
  const task = db.tasks.find((t) => t.id === openTaskId)
  return (
    <Drawer open={!!task} onClose={() => openTask(null)}>
      {task && <TaskDetail key={task.id} task={task} />}
    </Drawer>
  )
}

function TaskDetail({ task }: { task: Task }) {
  const { openTask, actions, clientName } = useApp()
  const [title, setTitle] = useState(task.title)
  useEffect(() => setTitle(task.title), [task.title])

  return (
    <>
      <header className="border-b border-slate-200 bg-white px-5 pb-4 pt-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className={STAGE_STYLE[task.stage].badge}>{stageLabel(task)}</Badge>
            <Badge className="bg-slate-100 text-slate-600">{TYPE_LABEL[task.type]}</Badge>
            <Badge className="bg-cyan-50 text-cyan-800">{clientName(task.client_id) || AREA_LABEL[task.area]}</Badge>
            {task.current_version > 1 && <Badge className="bg-violet-100 text-violet-700">Versión {task.current_version}</Badge>}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                openTask(null)
                openAssistant(`Sobre la tarea "${task.title}" (${clientName(task.client_id) || 'MediaDesign'}, ${TYPE_LABEL[task.type]}): `)
              }}
              className="flex items-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold text-cyan-700 hover:bg-cyan-50"
              title="Pedirle ayuda al asistente con esta tarea: copy, pasos, mensaje al cliente…"
            >
              <Icon name="sparkles" size={16} /> <span className="hidden sm:inline">Asistente</span>
            </button>
            <button
              onClick={() => {
                if (confirm(`¿Eliminar "${task.title}"? No se puede deshacer.`)) {
                  actions.deleteTask(task)
                  openTask(null)
                }
              }}
              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              title="Eliminar tarea"
            >
              <Icon name="trash" size={17} />
            </button>
            <button onClick={() => openTask(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cerrar">
              <Icon name="x" />
            </button>
          </div>
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== task.title && actions.updateTask(task, { title: title.trim() })}
          className="w-full rounded-lg bg-transparent text-xl font-bold text-slate-900 outline-none focus:bg-slate-50 sm:text-2xl"
        />
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
        <FlowPanel task={task} />
        <PiecesPanel task={task} />
        <ClientApprovalPanel task={task} />
        <TimePanel task={task} />
        <InfoPanel task={task} />
        <BlockPanel task={task} />
        {task.stage === 'aprobado' && <OutputPanel task={task} />}
        <DescriptionPanel task={task} />
        <LinksPanel task={task} />
        <ReviewsPanel task={task} />
        <CommentsPanel task={task} />
      </div>
    </>
  )
}

function Panel({ title, icon, children, right }: { title: string; icon: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Icon name={icon} size={16} className="text-slate-500" /> {title}
        </h3>
        {right}
      </div>
      {children}
    </section>
  )
}

/** Acción principal según la etapa: empezar, enviar a revisión, aprobar / pedir cambios. */
function FlowPanel({ task }: { task: Task }) {
  const { actions, member, me, db } = useApp()
  const [changesOpen, setChangesOpen] = useState(false)
  const [exceptionOpen, setExceptionOpen] = useState(false)
  const assignee = member(task.assignee_id)
  const reviewer = member(task.reviewer_id)
  const lastReview = db.task_reviews.filter((r) => r.task_id === task.id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const isReviewer = task.reviewer_id === me.id

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <Ownership task={task} />
      {task.requires_review && (
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          <PersonState label="Hace" member={assignee} state={task.stage === 'revision' || task.stage === 'aprobado' ? `Envió versión ${task.current_version}` : task.stage === 'en_trabajo' ? 'Trabajando' : 'Por empezar'} ok={task.stage === 'revision' || task.stage === 'aprobado'} />
          <PersonState
            label="Revisa"
            member={reviewer}
            state={task.stage === 'aprobado' ? 'Aprobado' : task.stage === 'revision' ? 'Pendiente de revisión' : reviewer ? 'Esperando entrega' : 'Se asigna al enviar'}
            ok={task.stage === 'aprobado'}
            pending={task.stage === 'revision'}
          />
        </div>
      )}

      {task.stage === 'en_trabajo' && lastReview?.decision === 'cambios_solicitados' && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          <b>{member(lastReview.reviewer_id)?.name} pidió cambios (v{lastReview.version}):</b> {lastReview.comment}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {task.stage === 'pendiente' && (
          <Button onClick={() => actions.moveTask(task, 'en_trabajo')}>
            <Icon name="arrowRight" size={16} /> Empezar a trabajar
          </Button>
        )}
        {task.stage === 'en_trabajo' &&
          (task.requires_review ? (
            <Button onClick={() => actions.sendToReview(task)}>
              <Icon name="send" size={16} /> Enviar a revisión
            </Button>
          ) : (
            <Button variant="success" onClick={() => actions.complete(task)}>
              <Icon name="check" size={16} /> Marcar como completada
            </Button>
          ))}
        {task.stage === 'pendiente' && !task.requires_review && (
          <Button variant="secondary" onClick={() => actions.complete(task)}>
            Marcar como completada
          </Button>
        )}
        {task.stage === 'revision' && (
          <>
            {isReviewer ? (
              <>
                <Button variant="success" onClick={() => actions.approve(task)}>
                  <Icon name="check" size={16} /> Aprobar
                </Button>
                <Button variant="danger" onClick={() => setChangesOpen(true)}>
                  <Icon name="undo" size={16} /> Solicitar cambios
                </Button>
              </>
            ) : (
              <>
                <p className="flex-1 text-sm text-slate-500">
                  Esperando la revisión de <b className="text-slate-700">{reviewer?.name ?? '—'}</b>.
                </p>
                <NudgeButton task={task} />
                {me.role === 'admin' && (
                  <Button variant="secondary" size="sm" onClick={() => setExceptionOpen(true)}>
                    Aprobar como excepción
                  </Button>
                )}
              </>
            )}
          </>
        )}
        {task.stage === 'aprobado' && (
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-100">
              <Icon name="check" size={14} />
            </span>
            {task.requires_review ? 'Aprobada — lista para programar o entregar' : 'Completada'}
          </p>
        )}
      </div>

      <ChangesModal open={changesOpen} onClose={() => setChangesOpen(false)} onSend={(c) => actions.requestChanges(task, c)} />
      <ExceptionModal open={exceptionOpen} onClose={() => setExceptionOpen(false)} reviewerName={reviewer?.name ?? 'el revisor'} onConfirm={(r) => actions.approve(task, r)} />
    </section>
  )
}

/**
 * "Zumbido": si quien revisa no da su devolución en 24 hs, quien entregó
 * le puede mandar un aviso con sonido y vibración. Se puede repetir cada 24 hs.
 */
function NudgeButton({ task }: { task: Task }) {
  const { actions, db, me, member } = useApp()
  const [, tick] = useState(0)
  // se recalcula cada minuto para que el botón se habilite solo al cumplirse las 24 hs
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60_000)
    return () => clearInterval(id)
  }, [])
  const state = nudgeState(task, db)
  if (!state || !task.reviewer_id || task.reviewer_id === me.id) return null
  const name = member(task.reviewer_id)?.name ?? 'quien revisa'
  if (!state.ready) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-400" title={`Si en ${state.hoursLeft} hs sigue sin devolución, vas a poder mandarle un zumbido`}>
        <Icon name="bell" size={13} />
        {state.alreadyNudged ? `Zumbido enviado · otro en ${state.hoursLeft} hs` : `Zumbido disponible en ${state.hoursLeft} hs`}
      </span>
    )
  }
  return (
    <Button variant="secondary" size="sm" onClick={() => actions.nudgeReview(task)} title={`Lleva ${state.waitingHours} hs esperando. Le llega a ${name} con sonido y vibración.`}>
      <Icon name="bell" size={14} /> {state.alreadyNudged ? 'Zumbar de nuevo' : `Zumbar a ${name}`}
    </Button>
  )
}

/** Quién tiene la tarea: tomar, pedir, pasar o liberar. */
function Ownership({ task }: { task: Task }) {
  const { member, userId, actions } = useApp()
  if (task.stage === 'aprobado') return null
  const owner = member(task.assignee_id)
  const requester = member(task.requested_by)
  const box = 'mb-4 flex flex-wrap items-center gap-3 rounded-xl px-3 py-2.5 text-sm'
  if (!task.assignee_id) {
    return (
      <div className={`${box} bg-cyan-50 text-cyan-900`}>
        <Icon name="inbox" size={16} />
        <span className="flex-1">Tarea <b>libre</b>: cualquiera de los dos la puede tomar.</span>
        <Button size="sm" onClick={() => actions.takeTask(task)}>
          Tomarla
        </Button>
      </div>
    )
  }
  if (task.assignee_id === userId) {
    if (task.requested_by) {
      return (
        <div className={`${box} bg-fuchsia-50 text-fuchsia-900`}>
          <Avatar member={requester} size={24} />
          <span className="flex-1">
            <b>{requester?.name}</b> quiere tomar esta tarea para ayudarte.
          </span>
          <Button size="sm" variant="success" onClick={() => actions.respondRequest(task, true)}>
            Pasársela
          </Button>
          <Button size="sm" variant="secondary" onClick={() => actions.respondRequest(task, false)}>
            Me la quedo
          </Button>
        </div>
      )
    }
    return (
      <div className={`${box} bg-slate-50 text-slate-600`}>
        <Avatar member={owner} size={24} />
        <span className="flex-1">Es tuya.</span>
        <Button size="sm" variant="ghost" onClick={() => actions.releaseTask(task)}>
          Liberar para que la tome otro
        </Button>
      </div>
    )
  }
  return (
    <div className={`${box} bg-slate-50 text-slate-600`}>
      <Avatar member={owner} size={24} />
      <span className="flex-1">
        La tiene <b>{owner?.name}</b>.
      </span>
      {task.requested_by === userId ? (
        <>
          <span className="text-xs text-fuchsia-700">Se la pediste</span>
          <Button size="sm" variant="ghost" onClick={() => actions.cancelRequest(task)}>
            Cancelar pedido
          </Button>
        </>
      ) : task.requested_by ? (
        <span className="text-xs text-slate-400">Ya tiene un pedido pendiente</span>
      ) : (
        <Button size="sm" variant="secondary" onClick={() => actions.requestTask(task)}>
          <Icon name="send" size={13} /> Pedir para ayudar
        </Button>
      )}
    </div>
  )
}

function PersonState({ label, member, state, ok, pending }: { label: string; member?: ReturnType<ReturnType<typeof useApp>['member']>; state: string; ok?: boolean; pending?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
      <Avatar member={member} size={32} />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wide text-slate-400">{label}</p>
        <p className="truncate text-sm font-medium text-slate-800">{member?.name ?? 'Sin asignar'}</p>
      </div>
      <Badge className={ok ? 'bg-emerald-100 text-emerald-700' : pending ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-600'}>{state}</Badge>
    </div>
  )
}

function ChangesModal({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (c: string) => void }) {
  const [c, setC] = useState('')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Solicitar cambios"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            disabled={!c.trim()}
            onClick={() => {
              onSend(c.trim())
              setC('')
              onClose()
            }}
          >
            Enviar cambios
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-slate-500">La tarea vuelve a "En trabajo" y la próxima entrega será una versión nueva. Queda registrado en el historial.</p>
      <Textarea autoFocus rows={4} value={c} onChange={(e) => setC(e.target.value)} placeholder="Ej: Cambiar la primera toma y reducir el texto." />
    </Modal>
  )
}

function ExceptionModal({ open, onClose, reviewerName, onConfirm }: { open: boolean; onClose: () => void; reviewerName: string; onConfirm: (reason: string) => void }) {
  const [r, setR] = useState('')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Aprobación excepcional"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="success"
            disabled={!r.trim()}
            onClick={() => {
              onConfirm(r.trim())
              onClose()
            }}
          >
            Aprobar igual
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-slate-600">
        Vas a aprobar esto en lugar de <b>{reviewerName}</b>. Queda registrado como excepción con el motivo.
      </p>
      <Input autoFocus value={r} onChange={(e) => setR(e.target.value)} placeholder="Motivo: publicación urgente, no está disponible…" />
    </Modal>
  )
}

function InfoPanel({ task }: { task: Task }) {
  const { db, members, actions } = useApp()
  const projects = db.projects.filter((p) => p.client_id === task.client_id)
  const upd = (patch: Partial<Task>) => actions.updateTask(task, patch)
  const sel = 'w-full rounded-lg border border-transparent bg-slate-50 px-2.5 py-1.5 text-sm text-slate-800 outline-none hover:border-slate-200 focus:border-cyan-400'
  const deal = db.deals.find((d) => d.id === task.deal_id)

  return (
    <Panel title="Información" icon="list">
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Row label="Cliente">
          <select className={sel} value={task.client_id ?? ''} onChange={(e) => upd({ client_id: e.target.value || null, project_id: null, area: e.target.value ? 'client_work' : task.area === 'client_work' ? 'internal' : task.area })}>
            <option value="">— MediaDesign —</option>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Proyecto">
          <select className={sel} value={task.project_id ?? ''} onChange={(e) => upd({ project_id: e.target.value || null })} disabled={!task.client_id}>
            <option value="">— Sin proyecto —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Tipo">
          <select className={sel} value={task.type} onChange={(e) => upd({ type: e.target.value as TaskType })}>
            {Object.entries(TYPE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Área">
          <select className={sel} value={task.area} onChange={(e) => upd({ area: e.target.value as Area })}>
            {Object.entries(AREA_LABEL).map(([v, l]) => (
              <option key={v} value={v} disabled={v === 'client_work' && !task.client_id}>
                {l}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Responsable">
          <select className={sel} value={task.assignee_id ?? ''} onChange={(e) => upd({ assignee_id: e.target.value || null })}>
            <option value="">Libre</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Revisa">
          <select className={sel} value={task.reviewer_id ?? ''} onChange={(e) => upd({ reviewer_id: e.target.value || null })} disabled={!task.requires_review}>
            <option value="">Automático (el otro)</option>
            {members
              .filter((m) => m.id !== task.assignee_id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </Row>
        <Row label="Prioridad">
          <select className={sel} value={task.priority} onChange={(e) => upd({ priority: e.target.value as Priority })}>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </select>
        </Row>
        <Row label="Fecha límite">
          <input type="date" className={sel} value={task.due_date ?? ''} onChange={(e) => upd({ due_date: e.target.value || null })} />
        </Row>
        <Row label="Etapa (mover a mano)">
          <select className={sel} value={task.stage} onChange={(e) => actions.moveTask(task, e.target.value as Stage)}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s === 'aprobado' && !task.requires_review ? 'Completada' : STAGE_LABEL[s]}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Revisión">
          <label className="flex items-center gap-2 px-1 py-1.5 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-[#18375d]" checked={task.requires_review} onChange={(e) => upd({ requires_review: e.target.checked })} />
            Requiere revisión
          </label>
        </Row>
      </div>
      {deal && (
        <p className="mt-3 rounded-lg bg-fuchsia-50 px-3 py-2 text-xs text-fuchsia-800">
          Vinculada a la oportunidad de venta <b>{deal.name}</b>
        </p>
      )}
    </Panel>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 px-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      {children}
    </div>
  )
}

function BlockPanel({ task }: { task: Task }) {
  const { actions } = useApp()
  const [choosing, setChoosing] = useState(false)
  const [reason, setReason] = useState(BLOCK_REASONS[0])
  const [detail, setDetail] = useState('')

  if (task.blocked) {
    return (
      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-100 text-rose-600">
          <Icon name="lock" size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-rose-800">Bloqueada</p>
          <p className="text-sm text-rose-700">{task.blocked_reason}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => actions.setBlocked(task, false)}>
          Desbloquear
        </Button>
      </section>
    )
  }
  if (!choosing) {
    return (
      <button onClick={() => setChoosing(true)} className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-500 hover:border-rose-300 hover:text-rose-600">
        <Icon name="lock" size={16} /> Marcar como bloqueada (está esperando algo)
      </button>
    )
  }
  return (
    <section className="rounded-2xl border border-rose-200 bg-white p-4">
      <p className="mb-3 text-sm font-semibold text-slate-800">¿Por qué está bloqueada?</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Select value={reason} onChange={(e) => setReason(e.target.value)}>
          {BLOCK_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Select>
        <Input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Detalle (opcional)" />
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={() => setChoosing(false)}>
          Cancelar
        </Button>
        <Button
          variant="danger"
          size="sm"
          onClick={() => {
            actions.setBlocked(task, true, detail.trim() ? `${reason} — ${detail.trim()}` : reason)
            setChoosing(false)
            setDetail('')
          }}
        >
          Bloquear
        </Button>
      </div>
    </section>
  )
}

function OutputPanel({ task }: { task: Task }) {
  const { actions } = useApp()
  const opts: OutputStatus[] = ['sin_programar', 'programado', 'listo']
  return (
    <Panel title="Salida (publicación / entrega)" icon="megaphone">
      <div className="flex flex-wrap gap-2">
        {opts.map((o) => (
          <button
            key={o}
            onClick={() => actions.setOutput(task, o, o === 'programado' ? task.scheduled_at : o === 'sin_programar' ? null : task.scheduled_at)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
              task.output_status === o ? (o === 'listo' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-[#18375d] bg-[#18375d] text-white') : 'border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {outputLabel(task.type, o)}
          </button>
        ))}
      </div>
      {task.output_status === 'programado' && (
        <div className="mt-3 max-w-xs">
          <p className="mb-1 text-xs text-slate-500">Fecha y hora programada</p>
          <Input type="datetime-local" value={toLocalInput(task.scheduled_at)} onChange={(e) => actions.setOutput(task, 'programado', fromLocalInput(e.target.value))} />
        </div>
      )}
    </Panel>
  )
}

function DescriptionPanel({ task }: { task: Task }) {
  const { actions } = useApp()
  const [d, setD] = useState(task.description ?? '')
  useEffect(() => setD(task.description ?? ''), [task.description])
  return (
    <Panel title="Descripción" icon="edit">
      <Textarea value={d} onChange={(e) => setD(e.target.value)} onBlur={() => d !== (task.description ?? '') && actions.updateTask(task, { description: d })} placeholder="Brief, detalles, qué pidió el cliente…" />
    </Panel>
  )
}

function LinksPanel({ task }: { task: Task }) {
  const { db, actions } = useApp()
  const links = db.task_links.filter((l) => l.task_id === task.id)
  const [adding, setAdding] = useState(false)
  const [type, setType] = useState<LinkType>('canva')
  const [url, setUrl] = useState('')
  const [label, setLabel] = useState('')
  const LINK_ICON: Record<LinkType, string> = { canva: 'edit', drive: 'folder', capcut: 'eye', github: 'link', web: 'external', documento: 'list', otro: 'link' }

  return (
    <Panel
      title="Enlaces"
      icon="link"
      right={
        !adding && (
          <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
            <Icon name="plus" size={14} /> Agregar enlace
          </Button>
        )
      }
    >
      {links.length === 0 && !adding && <p className="text-sm text-slate-400">Sin enlaces. Guardá acá el link editable de Canva, Drive, CapCut o GitHub.</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {links.map((l) => (
          <div key={l.id} className="group flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-50 text-cyan-700">
              <Icon name={LINK_ICON[l.type]} size={16} />
            </span>
            <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-medium text-slate-800 hover:underline">{l.label || LINK_LABEL[l.type]}</span>
              <span className="block truncate text-xs text-slate-400">Abrir en {LINK_LABEL[l.type]} ↗</span>
            </a>
            <button onClick={() => actions.removeLink(l.id)} className="rounded p-1 text-slate-300 opacity-0 hover:text-rose-500 group-hover:opacity-100" title="Quitar">
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
      {adding && (
        <div className="mt-3 grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[140px_1fr]">
          <Select value={type} onChange={(e) => setType(e.target.value as LinkType)}>
            {Object.entries(LINK_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
          <Input className="sm:col-span-2" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nombre (opcional): Diseño final, Tomas originales…" />
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
            <Button
              size="sm"
              disabled={!url.trim()}
              onClick={async () => {
                const u = url.trim()
                await actions.addLink(task, { type, url: /^https?:\/\//.test(u) ? u : `https://${u}`, label: label.trim() || null })
                setUrl('')
                setLabel('')
                setAdding(false)
              }}
            >
              Guardar
            </Button>
          </div>
        </div>
      )}
    </Panel>
  )
}

function ReviewsPanel({ task }: { task: Task }) {
  const { db, member } = useApp()
  const reviews = db.task_reviews.filter((r) => r.task_id === task.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  if (reviews.length === 0) return null
  return (
    <Panel title="Historial de revisiones" icon="clock">
      <ol className="space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className="flex gap-3">
            <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${r.decision === 'aprobado' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
              <Icon name={r.decision === 'aprobado' ? 'check' : 'undo'} size={14} />
            </span>
            <div className="text-sm">
              <p className="text-slate-800">
                <b>{member(r.reviewer_id)?.name}</b> {r.decision === 'aprobado' ? 'aprobó' : 'pidió cambios en'} la versión {r.version}
                {r.is_exception && <Badge className="ml-2 bg-orange-100 text-orange-700">Excepción</Badge>}
              </p>
              {r.comment && <p className="mt-0.5 text-slate-600">“{r.comment}”</p>}
              <p className="text-xs text-slate-400">
                {shortDate(localDay(r.created_at))} · {timeOf(r.created_at)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function CommentsPanel({ task }: { task: Task }) {
  const { db, member, actions } = useApp()
  const [msg, setMsg] = useState('')
  const comments = db.comments.filter((c) => c.task_id === task.id).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const send = async () => {
    const m = msg.trim()
    if (!m) return
    setMsg('')
    await actions.addComment(task, m)
  }
  return (
    <Panel title="Comentarios" icon="message">
      <div className="space-y-3">
        {comments.length === 0 && <p className="text-sm text-slate-400">Todavía no hay comentarios.</p>}
        {comments.map((c) => (
          <div key={c.id} className="flex gap-2.5">
            <Avatar member={member(c.author_id)} size={28} />
            <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
              <p className="text-xs text-slate-500">
                <b className="text-slate-700">{member(c.author_id)?.name ?? 'Cliente'}</b> · {relativeTime(c.created_at)}
              </p>
              <p className="whitespace-pre-wrap text-sm text-slate-800">{c.message}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Input
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Escribí un comentario sobre este trabajo…"
        />
        <Button onClick={send} disabled={!msg.trim()} aria-label="Enviar comentario">
          <Icon name="send" size={16} />
        </Button>
      </div>
    </Panel>
  )
}
