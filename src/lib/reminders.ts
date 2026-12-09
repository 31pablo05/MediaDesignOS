import { addDays, localDay, money, timeOf, today } from './dates'
import type { DB, Member } from './types'

/**
 * Recordatorios de lo que se viene: eventos del calendario, entregas,
 * publicaciones y cobros. Se avisan un día antes ("mañana…") y, los eventos
 * con hora, también el mismo día ("hoy a las…").
 */
export interface Reminder {
  /** Identifica el aviso: no se repite en el mismo dispositivo */
  key: string
  when: 'hoy' | 'mañana'
  /** Día (YYYY-MM-DD) y hora (HH:mm) si tiene */
  day: string
  time?: string
  kind: 'evento' | 'entrega' | 'publicacion' | 'cobro'
  title: string
  /** Frase lista para mostrar: "Acordate que mañana tenés…" */
  text: string
  /** Adónde lleva tocarlo */
  to: string
}

export function buildReminders(db: DB, me: Member, clientName: (id: string | null | undefined) => string): Reminder[] {
  const t = today()
  const tomorrow = addDays(t, 1)
  const out: Reminder[] = []
  const at = (time?: string) => (time && time !== '00:00' ? ` a las ${time}` : '')
  const forClient = (id: string | null | undefined) => {
    const n = clientName(id)
    return n ? ` con ${n}` : ''
  }
  const ofClient = (id: string | null | undefined) => {
    const n = clientName(id)
    return n ? ` (${n})` : ''
  }

  // Eventos del calendario: son de los dos
  db.events.forEach((e) => {
    const day = localDay(e.starts_at)
    if (day !== t && day !== tomorrow) return
    const when = day === t ? 'hoy' : 'mañana'
    const time = timeOf(e.starts_at)
    // El mismo día solo se avisa si todavía no pasó
    if (when === 'hoy' && new Date(e.starts_at).getTime() < Date.now()) return
    const what = `“${e.title}”`
    const where = e.location ? ` en ${e.location}` : ''
    out.push({
      key: `ev-${e.id}-${when}-${e.starts_at}`,
      when,
      day,
      time,
      kind: 'evento',
      title: e.title,
      text: `Acordate que ${when} tenés ${what}${forClient(e.client_id)}${at(time)}${where}.`,
      to: `/calendario`,
    })
  })

  // Entregas: las mías y las que nadie tomó
  db.tasks.forEach((task) => {
    if (task.stage === 'aprobado') return
    const mine = task.assignee_id === me.id || (!task.assignee_id && task.created_by === me.id) || (task.stage === 'revision' && task.reviewer_id === me.id)
    if (task.due_date === tomorrow && (mine || !task.assignee_id)) {
      const state =
        task.stage === 'pendiente'
          ? 'todavía no arrancó, conviene empezar hoy'
          : task.stage === 'en_trabajo'
            ? 'está en trabajo'
            : task.reviewer_id === me.id
              ? 'te toca revisarla'
              : 'está en revisión'
      out.push({
        key: `due-${task.id}-${task.due_date}`,
        when: 'mañana',
        day: tomorrow,
        kind: 'entrega',
        title: task.title,
        text: `Mañana vence “${task.title}”${ofClient(task.client_id)}: ${state}.`,
        to: `/?tarea=${task.id}`,
      })
    }
    if (task.scheduled_at && task.output_status === 'programado' && localDay(task.scheduled_at) === tomorrow && (mine || !task.assignee_id)) {
      out.push({
        key: `pub-${task.id}-${task.scheduled_at}`,
        when: 'mañana',
        day: tomorrow,
        time: timeOf(task.scheduled_at),
        kind: 'publicacion',
        title: task.title,
        text: `Mañana se publica “${task.title}”${ofClient(task.client_id)}${at(timeOf(task.scheduled_at))}: todavía no está aprobada.`,
        to: `/?tarea=${task.id}`,
      })
    }
  })

  // Cobros que vencen mañana
  db.payments.forEach((p) => {
    if (p.status !== 'pending' || p.due_date !== tomorrow) return
    out.push({
      key: `pay-${p.id}-${p.due_date}`,
      when: 'mañana',
      day: tomorrow,
      kind: 'cobro',
      title: p.description,
      text: `Mañana vence el cobro de ${clientName(p.client_id) || 'un cliente'}: ${p.description} (${money(p.amount)}).`,
      to: '/cobros',
    })
  })

  const rank = { hoy: 0, mañana: 1 }
  return out.sort((a, b) => rank[a.when] - rank[b.when] || (a.time ?? '99').localeCompare(b.time ?? '99'))
}

// ---------------------------------------------------------------------
// Qué avisos ya se mostraron en este dispositivo
// ---------------------------------------------------------------------

const KEY = 'mdos-reminded'

function readSeen(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function wasReminded(key: string) {
  return key in readSeen()
}

export function markReminded(keys: string[]) {
  const seen = readSeen()
  const t = today()
  keys.forEach((k) => (seen[k] = t))
  // se limpian los de hace más de una semana
  const limit = addDays(t, -7)
  Object.keys(seen).forEach((k) => seen[k] < limit && delete seen[k])
  try {
    localStorage.setItem(KEY, JSON.stringify(seen))
  } catch {
    /* ignore */
  }
}
