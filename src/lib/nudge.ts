import type { DB, Message, Task } from './types'

/** Horas que tiene que esperar quien entregó antes de poder "zumbar" a quien revisa. */
export const NUDGE_AFTER_HOURS = 24
const HOUR = 3_600_000

/** Cuándo se mandó la tarea a revisión (último "envió a revisión"; si no está, la última edición). */
export function reviewSentAt(task: Task, db: Pick<DB, 'activity_log'>): string | null {
  const sent = db.activity_log
    .filter((a) => a.entity_id === task.id && a.action === 'envió a revisión')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  return sent?.created_at ?? task.updated_at ?? task.created_at ?? null
}

/** Último zumbido mandado para esta tarea desde que está en revisión. */
export function lastNudgeAt(task: Task, db: Pick<DB, 'activity_log'>, since: string | null): string | null {
  const n = db.activity_log
    .filter((a) => a.entity_id === task.id && a.action === 'zumbó' && (!since || a.created_at >= since))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  return n?.created_at ?? null
}

export interface NudgeState {
  /** Horas que lleva esperando la devolución */
  waitingHours: number
  /** Ya se puede mandar el zumbido */
  ready: boolean
  /** Horas que faltan para poder mandarlo (0 si ya se puede) */
  hoursLeft: number
  /** Ya se mandó uno en esta ronda (se puede repetir cada 24 hs) */
  alreadyNudged: boolean
}

/** Se puede zumbar una vez pasadas 24 hs de la entrega, y después cada 24 hs desde el último zumbido. */
export function nudgeState(task: Task, db: Pick<DB, 'activity_log'>, now = Date.now()): NudgeState | null {
  if (task.stage !== 'revision') return null
  const sent = reviewSentAt(task, db)
  if (!sent) return null
  const last = lastNudgeAt(task, db, sent)
  const from = new Date(last ?? sent).getTime()
  const elapsed = (now - from) / HOUR
  return {
    waitingHours: Math.floor((now - new Date(sent).getTime()) / HOUR),
    ready: elapsed >= NUDGE_AFTER_HOURS,
    hoursLeft: Math.max(0, Math.ceil(NUDGE_AFTER_HOURS - elapsed)),
    alreadyNudged: !!last,
  }
}

// ---------------------------------------------------------------------
// Zumbido en el Canal: para cuando la otra persona no contesta el chat
// ---------------------------------------------------------------------

/** Segundos de espera entre un zumbido y otro de la misma persona (para que no sea spam). */
export const CHAT_BUZZ_COOLDOWN_S = 60

/** Frases que salen al azar si no escribiste nada antes de zumbar. */
export const CHAT_BUZZ_PHRASES = [
  '¡Contestame! 😤',
  '¿Hola? ¿Hay alguien ahí? 👀',
  '¡Bzzz! Te estoy hablando 📣',
  'Dale que te estoy esperando ⏳',
  '¡Despertate y contestá! 🛎️',
]

export const randomBuzzPhrase = () => CHAT_BUZZ_PHRASES[Math.floor(Math.random() * CHAT_BUZZ_PHRASES.length)]

/** Segundos que faltan para poder volver a zumbar en el Canal (0 = ya se puede). */
export function chatBuzzWait(messages: Message[], userId: string, now = Date.now()): number {
  const last = messages
    .filter((m) => m.kind === 'buzz' && m.author_id === userId)
    .reduce<string | null>((acc, m) => (!acc || m.created_at > acc ? m.created_at : acc), null)
  if (!last) return 0
  return Math.max(0, Math.ceil(CHAT_BUZZ_COOLDOWN_S - (now - new Date(last).getTime()) / 1000))
}
