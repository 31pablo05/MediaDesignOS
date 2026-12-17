import { addDays, today } from './dates'
import type { Payment } from './types'

/** Cuántos días antes del vencimiento aparece el cobro del mes siguiente. */
export const RECURRING_LEAD_DAYS = 7

/** "2026-12" + 1 → "2027-01" */
export function addMonths(period: string, n: number): string {
  const [y, m] = period.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Mismo día del mes en otro período (si el mes es más corto, el último día). */
export function sameDayIn(period: string, day: number): string {
  const [y, m] = period.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${period}-${String(Math.min(day, last)).padStart(2, '0')}`
}

/**
 * Cobros que faltan crear de los abonos mensuales: el del mes siguiente aparece
 * una semana antes de vencer. Si la app no se abrió por un tiempo, se ponen al día
 * (como mucho 12 meses por abono).
 */
export function missingRecurring(payments: Payment[]): Partial<Payment>[] {
  const series = new Map<string, Payment[]>()
  payments.forEach((p) => {
    if (!p.series_id) return
    const list = series.get(p.series_id) ?? []
    list.push(p)
    series.set(p.series_id, list)
  })
  const limit = addDays(today(), RECURRING_LEAD_DAYS)
  const out: Partial<Payment>[] = []
  series.forEach((list, seriesId) => {
    const latest = [...list].sort((a, b) => (a.period ?? a.due_date ?? '').localeCompare(b.period ?? b.due_date ?? '')).pop()!
    if (!latest.recurring || !latest.due_date) return
    const day = Number(latest.due_date.slice(8, 10))
    let period = latest.period ?? latest.due_date.slice(0, 7)
    for (let i = 0; i < 12; i++) {
      period = addMonths(period, 1)
      const due = sameDayIn(period, day)
      if (due > limit) break
      if (list.some((p) => p.period === period)) continue
      out.push({
        client_id: latest.client_id,
        project_id: latest.project_id,
        description: latest.description,
        amount: latest.amount,
        status: 'pending',
        due_date: due,
        paid_at: null,
        recurring: true,
        series_id: seriesId,
        period,
      })
    }
  })
  return out
}
