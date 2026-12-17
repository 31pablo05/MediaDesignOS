import { localDay } from './dates'
import { entryMonth, sumMinutes } from './time'
import type { DB, Task } from './types'

/** Cuándo se terminó una tarea: su última aprobación, o la última modificación si se completó sin revisión. */
export function doneAt(t: Task, db: DB): string | null {
  if (t.stage !== 'aprobado') return null
  const approved = db.task_reviews
    .filter((r) => r.task_id === t.id && r.decision === 'aprobado')
    .map((r) => r.created_at)
    .sort()
    .pop()
  return approved ?? t.updated_at ?? t.created_at
}

/** Vueltas de revisión: cuántas veces se pidieron cambios (internos). */
export const changeRounds = (t: Task, db: DB) => db.task_reviews.filter((r) => r.task_id === t.id && r.decision === 'cambios_solicitados').length

export const CONTENT_TYPES = new Set(['reel', 'post', 'historia', 'carrusel'])

export interface MonthStats {
  month: string
  done: Task[]
  /** Terminadas que tenían fecha de entrega */
  withDue: number
  onTime: number
  /** % a tiempo (null si ninguna tenía fecha) */
  onTimePct: number | null
  /** Con revisión: cuántas salieron sin pedido de cambios */
  reviewed: number
  firstTry: number
  firstTryPct: number | null
  avgRounds: number | null
  pieces: number
  minutes: number
  clientChanges: number
  clientApproved: number
}

/** Números de un mes (YYYY-MM) del estudio entero o de una persona. */
export function monthStats(db: DB, month: string, personId?: string): MonthStats {
  const done = db.tasks.filter((t) => {
    if (personId && t.assignee_id !== personId) return false
    const d = doneAt(t, db)
    return !!d && localDay(d).slice(0, 7) === month
  })
  const dueOnes = done.filter((t) => t.due_date)
  const onTime = dueOnes.filter((t) => localDay(doneAt(t, db)!) <= t.due_date!).length
  const reviewedTasks = done.filter((t) => t.requires_review)
  const rounds = reviewedTasks.map((t) => changeRounds(t, db))
  const firstTry = rounds.filter((r) => r === 0).length
  const entries = db.time_entries.filter((e) => entryMonth(e) === month && (!personId || e.user_id === personId))
  const clientAnswers = db.client_reviews.filter((r) => r.responded_at && localDay(r.responded_at).slice(0, 7) === month)
  return {
    month,
    done,
    withDue: dueOnes.length,
    onTime,
    onTimePct: dueOnes.length ? Math.round((onTime / dueOnes.length) * 100) : null,
    reviewed: reviewedTasks.length,
    firstTry,
    firstTryPct: reviewedTasks.length ? Math.round((firstTry / reviewedTasks.length) * 100) : null,
    avgRounds: rounds.length ? rounds.reduce((a, b) => a + b, 0) / rounds.length : null,
    pieces: done.filter((t) => CONTENT_TYPES.has(t.type)).length,
    minutes: sumMinutes(entries),
    clientChanges: clientAnswers.filter((r) => r.status === 'cambios').length,
    clientApproved: clientAnswers.filter((r) => r.status === 'aprobado').length,
  }
}

/** Minutos dedicados a un cliente en un mes. */
export function clientMinutes(db: DB, clientId: string, month: string): number {
  const taskIds = new Set(db.tasks.filter((t) => t.client_id === clientId).map((t) => t.id))
  return sumMinutes(db.time_entries.filter((e) => taskIds.has(e.task_id) && entryMonth(e) === month))
}

/** Lo que se le factura a un cliente en un mes: cobros que vencen ese mes (cobrados o no). */
export function clientBilled(db: DB, clientId: string, month: string): number {
  return db.payments.filter((p) => p.client_id === clientId && (p.due_date ?? p.paid_at ?? '').slice(0, 7) === month).reduce((a, p) => a + Number(p.amount), 0)
}
