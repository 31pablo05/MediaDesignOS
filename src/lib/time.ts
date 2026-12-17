import type { DB, TimeEntry } from './types'

/** Minutos de un registro de tiempo (si el reloj sigue corriendo, hasta ahora). */
export function entryMinutes(e: TimeEntry, now = Date.now()): number {
  if (e.ended_at || e.minutes != null) return e.minutes ?? Math.max(0, Math.round((new Date(e.ended_at!).getTime() - new Date(e.started_at).getTime()) / 60_000))
  return Math.max(0, Math.floor((now - new Date(e.started_at).getTime()) / 60_000))
}

/** "2 h 15 min", "45 min", "0 min" */
export function formatMinutes(min: number): string {
  const m = Math.round(min)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} h ${rest} min` : `${h} h`
}

/** Horas con un decimal: "12,5 h" */
export function formatHours(min: number): string {
  return `${(min / 60).toLocaleString('es-AR', { maximumFractionDigits: 1 })} h`
}

/** Reloj en vivo: "1:05:09" */
export function clock(startedAt: string, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/** El reloj que tiene prendido una persona (como mucho uno). */
export function runningEntry(db: DB, userId: string): TimeEntry | undefined {
  return db.time_entries.find((e) => e.user_id === userId && !e.ended_at && e.minutes == null)
}

/** Mes (YYYY-MM) en hora local de un registro. */
export function entryMonth(e: TimeEntry): string {
  const d = new Date(e.started_at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Total de minutos de los registros que cumplen el filtro. */
export function sumMinutes(entries: TimeEntry[], now = Date.now()): number {
  return entries.reduce((a, e) => a + entryMinutes(e, now), 0)
}
