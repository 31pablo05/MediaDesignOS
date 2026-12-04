import { daysFromToday, localDay, money, timeOf, today } from './dates'
import { DEAL_LABEL, EVENT_LABEL, STAGE_LABEL, TYPE_LABEL } from './labels'
import { taskDoneAt } from './taskDone'
import type { Member, Tables, Task } from './types'

type DB = { [K in keyof Tables]: Tables[K][] }

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function when(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = daysFromToday(iso.slice(0, 10))
  if (d === 0) return `${iso.slice(0, 10)} (HOY)`
  if (d === 1) return `${iso.slice(0, 10)} (mañana)`
  if (d < 0) return `${iso.slice(0, 10)} (VENCIDA hace ${-d} día${d === -1 ? '' : 's'})`
  return `${iso.slice(0, 10)} (en ${d} días)`
}

/**
 * Resume el estado del estudio en texto compacto para la IA.
 * Solo datos de trabajo: tareas, agenda, cobros y ventas. Sin contraseñas ni enlaces.
 */
export function buildAiContext(db: DB, me: Member, members: Member[], clientName: (id: string | null) => string): string {
  const name = (id: string | null | undefined) => members.find((m) => m.id === id)?.name ?? '—'
  const client = (id: string | null) => clientName(id) || 'MediaDesign (interno)'
  const now = new Date()
  const lines: string[] = []

  lines.push(`Hoy: ${DAYS[now.getDay()]} ${today()}. Quien pregunta: ${me.name}. Equipo: ${members.map((m) => m.name).join(', ')}.`)

  const open = db.tasks.filter((t) => t.stage !== 'aprobado')
  const order: Record<string, number> = { revision: 0, en_trabajo: 1, pendiente: 2 }
  open.sort((a, b) => order[a.stage] - order[b.stage] || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))

  const taskLine = (t: Task) => {
    const parts = [`[${STAGE_LABEL[t.stage]}] "${t.title}"`, client(t.client_id), TYPE_LABEL[t.type]]
    parts.push(t.assignee_id ? `hace: ${name(t.assignee_id)}` : 'LIBRE (sin responsable)')
    if (t.stage === 'revision') parts.push(`revisa: ${name(t.reviewer_id)} (en revisión desde ${localDay(t.updated_at ?? t.created_at)})`)
    if (t.due_date) parts.push(`vence ${when(t.due_date)}`)
    if (t.scheduled_at) parts.push(`publica ${when(t.scheduled_at)}`)
    if (t.priority === 'alta') parts.push('prioridad ALTA')
    if (t.blocked) parts.push(`BLOQUEADA${t.blocked_reason ? `: ${t.blocked_reason}` : ''}`)
    if (t.current_version > 1) parts.push(`versión ${t.current_version} (hubo pedido de cambios)`)
    if (t.requested_by) parts.push(`${name(t.requested_by)} pidió tomarla`)
    return `- ${parts.join(' · ')}`
  }

  lines.push('', `TAREAS ABIERTAS (${open.length}):`)
  open.slice(0, 150).forEach((t) => lines.push(taskLine(t)))

  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString()
  const done = db.tasks.filter((t) => t.stage === 'aprobado' && taskDoneAt(db.task_reviews, t) >= weekAgo).slice(0, 30)
  if (done.length) {
    lines.push('', 'TERMINADAS EN LOS ÚLTIMOS 7 DÍAS:')
    done.forEach((t) => lines.push(`- "${t.title}" · ${client(t.client_id)} · hizo ${name(t.assignee_id)} · ${localDay(taskDoneAt(db.task_reviews, t))}`))
  }

  const horizon = new Date(Date.now() + 14 * 864e5).toISOString()
  const events = db.events.filter((e) => e.starts_at >= new Date(Date.now() - 864e5).toISOString() && e.starts_at <= horizon).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  if (events.length) {
    lines.push('', 'AGENDA PRÓXIMOS 14 DÍAS:')
    events.slice(0, 40).forEach((e) => lines.push(`- ${when(e.starts_at)} ${timeOf(e.starts_at)} · ${EVENT_LABEL[e.type]} · ${e.title}${e.client_id ? ` · ${client(e.client_id)}` : ''}`))
  }

  const pending = db.payments.filter((p) => p.status === 'pending')
  if (pending.length) {
    lines.push('', 'COBROS PENDIENTES:')
    pending.slice(0, 30).forEach((p) => lines.push(`- ${client(p.client_id)} · ${p.description} · ${money(p.amount)}${p.due_date ? ` · vence ${when(p.due_date)}` : ''}`))
  }

  const deals = db.deals.filter((d) => d.status !== 'ganada' && d.status !== 'perdida')
  if (deals.length) {
    lines.push('', 'VENTAS EN CURSO:')
    deals.slice(0, 20).forEach((d) => lines.push(`- ${d.name} · ${DEAL_LABEL[d.status]}${d.next_action ? ` · próxima acción: ${d.next_action}` : ''}${d.next_action_date ? ` · ${when(d.next_action_date)}` : ''}`))
  }

  return lines.join('\n')
}
