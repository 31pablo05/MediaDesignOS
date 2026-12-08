import { localDay, timeOf, today } from './dates'
import type { DB, Member } from './types'

/**
 * Lo que la IA detecta en el Canal que no está anotado en ningún lado:
 * una tarea, un evento para el calendario o una idea.
 */
export interface CanalSuggestion {
  tipo: 'tarea' | 'evento' | 'idea'
  titulo: string
  detalle?: string
  /** YYYY-MM-DD */
  fecha?: string | null
  /** HH:mm (solo eventos) */
  hora?: string | null
  cliente?: string | null
  /** Frase del chat de donde sale */
  cita?: string | null
}

const DAYS = 4

/** Mensajes de texto de los últimos días + lo que ya está anotado, para que la IA compare. */
export function buildCanalContext(db: DB, members: Member[], clientNames: string[]): { text: string; count: number } {
  const since = new Date(Date.now() - DAYS * 864e5).toISOString()
  const name = (id: string | null) => members.find((m) => m.id === id)?.name ?? '—'
  const msgs = db.messages
    .filter((m) => m.created_at >= since && (m.kind ?? 'text') === 'text' && m.body.trim())
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .slice(-150)
  const lines: string[] = [`Hoy: ${today()}.`, `Clientes: ${clientNames.join(', ') || '—'}.`, '', `MENSAJES DEL CANAL (últimos ${DAYS} días):`]
  msgs.forEach((m) => lines.push(`[${localDay(m.created_at)} ${timeOf(m.created_at)}] ${name(m.author_id)}: ${m.body.replace(/\s+/g, ' ').slice(0, 500)}`))

  const recentFrom = new Date(Date.now() - 45 * 864e5).toISOString()
  lines.push('', 'YA ANOTADO — TAREAS:')
  db.tasks.filter((t) => t.stage !== 'aprobado' || t.created_at >= recentFrom).slice(0, 200).forEach((t) => lines.push(`- ${t.title}${t.due_date ? ` (${t.due_date})` : ''}`))
  lines.push('', 'YA ANOTADO — CALENDARIO:')
  db.events.filter((e) => e.starts_at >= recentFrom).slice(0, 100).forEach((e) => lines.push(`- ${e.title} (${localDay(e.starts_at)})`))
  lines.push('', 'YA ANOTADO — IDEAS:')
  db.ideas.filter((i) => !i.converted_task_id).slice(0, 100).forEach((i) => lines.push(`- ${i.title}`))
  return { text: lines.join('\n'), count: msgs.length }
}

/** Saca la lista del texto que devuelve la IA (tolera texto alrededor del JSON). */
export function parseSuggestions(raw: string): CanalSuggestion[] {
  const start = raw.indexOf('[')
  const end = raw.lastIndexOf(']')
  if (start < 0 || end <= start) return []
  try {
    const list = JSON.parse(raw.slice(start, end + 1))
    if (!Array.isArray(list)) return []
    return list
      .filter((s) => s && typeof s.titulo === 'string' && ['tarea', 'evento', 'idea'].includes(s.tipo))
      .map((s) => ({
        tipo: s.tipo,
        titulo: String(s.titulo).slice(0, 140),
        detalle: s.detalle ? String(s.detalle).slice(0, 400) : undefined,
        fecha: /^\d{4}-\d{2}-\d{2}$/.test(s.fecha ?? '') ? s.fecha : null,
        hora: /^\d{1,2}:\d{2}$/.test(s.hora ?? '') ? String(s.hora).padStart(5, '0') : null,
        cliente: s.cliente ? String(s.cliente) : null,
        cita: s.cita ? String(s.cita).slice(0, 200) : null,
      }))
      .slice(0, 6)
  } catch {
    return []
  }
}

/** Busca el cliente por nombre (sin importar mayúsculas ni tildes). */
export function matchClient<T extends { id: string; name: string }>(clients: T[], name: string | null | undefined): string | null {
  if (!name) return null
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  const n = norm(name)
  return clients.find((c) => norm(c.name) === n)?.id ?? clients.find((c) => norm(c.name).includes(n) || n.includes(norm(c.name)))?.id ?? null
}
