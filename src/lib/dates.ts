const DAY = 86_400_000

/** Fecha local en formato YYYY-MM-DD (sin corrimientos de zona horaria). */
export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Día local (YYYY-MM-DD) de una fecha-hora guardada en UTC. */
export function localDay(isoDateTime: string): string {
  return toISODate(new Date(isoDateTime))
}

export function today(): string {
  return toISODate(new Date())
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return toISODate(new Date(y, m - 1, d + days))
}

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function daysFromToday(iso: string): number {
  return Math.round((parseDate(iso).getTime() - parseDate(today()).getTime()) / DAY)
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
export const MONTHS_LONG = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const diff = daysFromToday(iso)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Mañana'
  if (diff === -1) return 'Ayer'
  const d = parseDate(iso)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}

export function longToday(): string {
  const d = new Date()
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS_LONG[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`
}

export function timeOf(isoDateTime: string): string {
  const d = new Date(isoDateTime)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function relativeTime(isoDateTime: string): string {
  const diff = Date.now() - new Date(isoDateTime).getTime()
  const min = Math.round(diff / 60_000)
  if (min < 1) return 'Recién'
  if (min < 60) return `Hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `Hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'Ayer' : `Hace ${d} días`
}

/** Para inputs datetime-local: ISO → "YYYY-MM-DDTHH:mm" en hora local. */
export function toLocalInput(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return ''
  const d = new Date(isoDateTime)
  return `${toISODate(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function fromLocalInput(value: string): string | null {
  if (!value) return null
  return new Date(value).toISOString()
}

export function money(n: number | null | undefined): string {
  if (n == null) return '—'
  return '$ ' + Math.round(n).toLocaleString('es-AR')
}
