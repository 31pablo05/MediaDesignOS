import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Button, Card, EmptyState, Field, Icon, Input, Modal, PageHeader, Select } from '../components/ui'
import { daysFromToday, money, shortDate, today } from '../lib/dates'
import type { Payment } from '../lib/types'
import { useApp } from '../state/store'

export function paymentState(p: Payment): 'paid' | 'overdue' | 'pending' {
  if (p.status === 'paid') return 'paid'
  if (p.due_date && daysFromToday(p.due_date) < 0) return 'overdue'
  return 'pending'
}
const STATE_LABEL = { paid: 'Cobrado', overdue: 'Vencido', pending: 'Pendiente' }
const STATE_STYLE = { paid: 'bg-emerald-100 text-emerald-700', overdue: 'bg-rose-100 text-rose-700', pending: 'bg-amber-100 text-amber-800' }

export default function Cobros() {
  const { db } = useApp()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'todos' | 'pending' | 'overdue' | 'paid'>('todos')
  const month = today().slice(0, 7)
  const inMonth = (d?: string | null) => !!d && d.slice(0, 7) === month

  const pendingMonth = db.payments.filter((p) => p.status === 'pending' && (inMonth(p.due_date) || paymentState(p) === 'overdue')).reduce((a, p) => a + Number(p.amount), 0)
  const paidMonth = db.payments.filter((p) => p.status === 'paid' && inMonth(p.paid_at)).reduce((a, p) => a + Number(p.amount), 0)
  const overdue = db.payments.filter((p) => paymentState(p) === 'overdue')
  const list = db.payments.filter((p) => filter === 'todos' || paymentState(p) === filter)

  return (
    <div>
      <PageHeader
        title="Cobros"
        icon="money"
        subtitle="Qué hay que cobrar, qué se cobró y qué falta. Control simple, no contabilidad."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Icon name="plus" size={16} /> Nuevo cobro
          </Button>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Total label="Cobrado este mes" value={paidMonth} tone="text-emerald-600" />
        <Total label="Pendiente (mes + vencidos)" value={pendingMonth} tone="text-amber-600" />
        <Total label={`Vencidos (${overdue.length})`} value={overdue.reduce((a, p) => a + Number(p.amount), 0)} tone="text-rose-600" />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {(['todos', 'pending', 'overdue', 'paid'] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === f ? 'bg-[#18375d] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
            {f === 'todos' ? 'Todos' : STATE_LABEL[f]}
          </button>
        ))}
      </div>
      <PaymentsTable payments={list} />
      {open && <PaymentForm onClose={() => setOpen(false)} />}
    </div>
  )
}

function Total({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{money(value)}</p>
    </div>
  )
}

export function PaymentsTable({ payments, hideClient }: { payments: Payment[]; hideClient?: boolean }) {
  const { actions, clientName, db } = useApp()
  const [editing, setEditing] = useState<Payment | null>(null)
  const sorted = [...payments].sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
  if (sorted.length === 0)
    return (
      <Card>
        <EmptyState icon="money" title="Sin cobros cargados" />
      </Card>
    )
  return (
    <>
    <Card className="divide-y divide-slate-100">
      {sorted.map((p) => {
        const st = paymentState(p)
        const project = db.projects.find((x) => x.id === p.project_id)
        return (
          <div key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              {!hideClient && (
                <Link to={`/clientes/${p.client_id}?tab=cobros`} className="text-sm font-semibold text-slate-900 hover:underline">
                  {clientName(p.client_id)}
                </Link>
              )}
              <p className="text-sm text-slate-600">
                {p.description}
                {project && <span className="text-slate-400"> · {project.name}</span>}
                {p.series_id && (
                  <span className={`ml-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 align-middle text-[11px] font-semibold ${p.recurring ? 'bg-cyan-50 text-cyan-700' : 'bg-slate-100 text-slate-500'}`} title={p.recurring ? 'Abono mensual: el del mes que viene se crea solo' : 'Era un abono mensual (ya no se repite)'}>
                    <Icon name="undo" size={11} /> {p.recurring ? 'Mensual' : 'Mensual (pausado)'}
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-400">{st === 'paid' ? `Cobrado ${shortDate(p.paid_at)}` : p.due_date ? `Vence ${shortDate(p.due_date)}` : 'Sin vencimiento'}</p>
            </div>
            <p className="w-32 text-right font-semibold text-slate-900">{money(Number(p.amount))}</p>
            <Badge className={STATE_STYLE[st]}>{STATE_LABEL[st]}</Badge>
            <div className="flex w-full justify-end gap-1 sm:w-auto">
              {st !== 'paid' ? (
                <Button size="sm" variant="success" onClick={() => actions.markPaid(p)}>
                  Marcar cobrado
                </Button>
              ) : (
                <Button size="sm" variant="secondary" onClick={() => confirm('¿Volver este cobro a pendiente?') && actions.markPending(p)} title="Deshacer el cobro">
                  <Icon name="undo" size={14} /> Volver a pendiente
                </Button>
              )}
              <button onClick={() => setEditing(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Editar">
                <Icon name="edit" size={15} />
              </button>
              <button
                onClick={() => confirm('¿Eliminar este cobro?') && actions.deletePayment(p.id)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500"
                title="Eliminar"
              >
                <Icon name="trash" size={15} />
              </button>
            </div>
          </div>
        )
      })}
    </Card>
    {editing && <PaymentForm payment={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

export function PaymentForm({ clientId, payment, onClose }: { clientId?: string; payment?: Payment; onClose: () => void }) {
  const { db, actions } = useApp()
  const [f, setF] = useState({
    client_id: payment?.client_id ?? clientId ?? '',
    project_id: payment?.project_id ?? '',
    description: payment?.description ?? '',
    amount: payment ? String(payment.amount) : '',
    due_date: payment?.due_date ?? '',
    status: payment?.status ?? 'pending',
    paid_at: payment?.paid_at ?? '',
    recurring: false,
  })
  // ¿Este cobro es parte de un abono que sigue activo?
  const seriesActive = !!payment?.series_id && db.payments.some((x) => x.series_id === payment.series_id && x.recurring)
  const projects = db.projects.filter((p) => p.client_id === f.client_id)
  const valid = f.client_id && f.description.trim() && Number(f.amount) > 0 && (f.status !== 'paid' || f.paid_at) && (!f.recurring || f.due_date)
  return (
    <Modal
      open
      onClose={onClose}
      title={payment ? 'Editar cobro' : 'Nuevo cobro'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!valid}
            onClick={async () => {
              const base = { client_id: f.client_id, project_id: f.project_id || null, description: f.description.trim(), amount: Number(f.amount), due_date: f.due_date || null }
              if (payment) {
                const paid = f.status === 'paid'
                await actions.updatePayment(payment.id, { ...base, status: paid ? 'paid' : 'pending', paid_at: paid ? f.paid_at : null })
              } else {
                await actions.createPayment({ ...base, paid_at: null, recurring: f.recurring })
              }
              onClose()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cliente *">
          <Select value={f.client_id} onChange={(e) => setF({ ...f, client_id: e.target.value, project_id: '' })} disabled={!!clientId && !payment}>
            <option value="">Elegí un cliente</option>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Proyecto (opcional)">
          <Select value={f.project_id} onChange={(e) => setF({ ...f, project_id: e.target.value })} disabled={!f.client_id}>
            <option value="">—</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Concepto *">
            <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Abono mensual, anticipo web 50%…" />
          </Field>
        </div>
        <Field label="Monto (ARS) *">
          <Input type="number" min="0" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        </Field>
        <Field label="Vence">
          <Input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} />
        </Field>
        {!payment && (
          <label className="flex items-start gap-3 rounded-xl border border-cyan-200 bg-cyan-50/60 px-3 py-2.5 sm:col-span-2">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-cyan-600" checked={f.recurring} onChange={(e) => setF({ ...f, recurring: e.target.checked })} />
            <span className="text-sm text-slate-700">
              <b>Abono mensual</b>: se repite solo todos los meses, el mismo día.
              <span className="block text-xs text-slate-500">El del mes siguiente aparece una semana antes de vencer. Avisa 3 días antes, el día anterior y si queda vencido.{f.recurring && !f.due_date && <b className="text-rose-600"> Poné la fecha de vencimiento.</b>}</span>
            </span>
          </label>
        )}
        {payment && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600 sm:col-span-2">
            <Icon name="undo" size={15} className="text-cyan-600" />
            <span className="flex-1">{seriesActive ? 'Es un abono mensual: se repite solo cada mes.' : payment.series_id ? 'Era un abono mensual, pero está pausado.' : 'Cobro único (no se repite).'}</span>
            {seriesActive ? (
              <Button size="sm" variant="secondary" onClick={() => confirm('¿Dejar de repetir este abono? Los meses ya creados quedan.') && actions.stopRecurring(payment)}>
                Dejar de repetir
              </Button>
            ) : (
              <Button size="sm" variant="secondary" disabled={!payment.due_date} title={payment.due_date ? '' : 'Necesita fecha de vencimiento'} onClick={() => actions.startRecurring(payment)}>
                {payment.series_id ? 'Volver a repetir' : 'Hacerlo mensual'}
              </Button>
            )}
          </div>
        )}
        {payment && (
          <>
            <Field label="Estado">
              <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Payment['status'], paid_at: e.target.value === 'paid' ? f.paid_at || today() : '' })}>
                <option value="pending">Pendiente</option>
                <option value="paid">Cobrado</option>
              </Select>
            </Field>
            {f.status === 'paid' && (
              <Field label="Fecha de cobro *">
                <Input type="date" value={f.paid_at} onChange={(e) => setF({ ...f, paid_at: e.target.value })} />
              </Field>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
