import { addDays, daysFromToday, localDay, today } from './dates'
import type { DB, Member } from './types'

/**
 * "Coach": sugerencias que arma la app sola, sin gastar IA.
 * Tareas olvidadas, ideas viejas, secciones que no se usan, cosas sin fecha.
 */
export interface Tip {
  id: string
  text: string
  /** Botón que lleva a algún lado */
  to?: string
  cta?: string
  /** Abrir una tarea puntual */
  taskId?: string
}

// ---------------------------------------------------------------------
// Visitas a cada sección (por dispositivo)
// ---------------------------------------------------------------------

const VISITS = 'mdos-visits'

interface Visits {
  since: string
  last: Record<string, string>
}

function readVisits(): Visits {
  try {
    const v = JSON.parse(localStorage.getItem(VISITS) ?? 'null')
    if (v?.since && v.last) return v
  } catch {
    /* ignore */
  }
  return { since: today(), last: {} }
}

export function trackVisit(path: string) {
  const section = '/' + (path.split('/')[1] ?? '')
  const v = readVisits()
  v.last[section] = today()
  try {
    localStorage.setItem(VISITS, JSON.stringify(v))
  } catch {
    /* ignore */
  }
}

const SECTIONS: { path: string; name: string; hint: string }[] = [
  { path: '/ideas', name: 'Ideas', hint: 'Sirve para tirar ideas sueltas de contenido o de clientes y después pasarlas a tarea con un clic.' },
  { path: '/calendario', name: 'Calendario', hint: 'Cargando las reuniones, grabaciones y visitas, te aviso el día antes.' },
  { path: '/ventas', name: 'Ventas', hint: 'Anotá cada contacto con su próxima acción y fecha, y te recuerdo cuándo hacer el seguimiento.' },
  { path: '/cobros', name: 'Cobros', hint: 'Si cargan lo que hay que cobrar a cada cliente, ves de un vistazo qué falta y qué está vencido.' },
  { path: '/clientes', name: 'Clientes', hint: 'Tener los datos, links y notas de cada cliente a mano ahorra buscar en el celu.' },
]

// ---------------------------------------------------------------------
// Sugerencias descartadas (vuelven a aparecer a la semana)
// ---------------------------------------------------------------------

const DISMISSED = 'mdos-coach-dismissed'

function readDismissed(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED) ?? '{}')
  } catch {
    return {}
  }
}

export function dismissTip(id: string) {
  const d = readDismissed()
  d[id] = today()
  try {
    localStorage.setItem(DISMISSED, JSON.stringify(d))
  } catch {
    /* ignore */
  }
}

export function isDismissed(id: string) {
  const d = readDismissed()[id]
  return !!d && daysFromToday(d) > -7
}

// ---------------------------------------------------------------------

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)
const ago = (iso: string) => -daysFromToday(localDay(iso))
const list = (titles: string[]) => titles.slice(0, 2).map((t) => `“${t}”`).join(' y ') + (titles.length > 2 ? ` y ${titles.length - 2} más` : '')

export function buildTips(db: DB, me: Member): Tip[] {
  const tips: Tip[] = []
  const t = today()
  const open = db.tasks.filter((x) => x.stage !== 'aprobado')
  const touched = (x: (typeof open)[number]) => x.updated_at ?? x.created_at

  // Tareas que están hace mucho sin moverse
  const stalePending = open.filter((x) => x.stage === 'pendiente' && (x.assignee_id === me.id || !x.assignee_id) && ago(touched(x)) >= 14)
  if (stalePending.length) {
    const oldest = [...stalePending].sort((a, b) => touched(a).localeCompare(touched(b)))
    tips.push({
      id: `stale-pend-${oldest.map((x) => x.id).join('.').slice(0, 60)}`,
      text: `${list(oldest.map((x) => x.title))} ${plural(stalePending.length, 'está', 'están')} en Pendiente hace más de dos semanas. ¿Se hacen, se les pone fecha o se borran?`,
      taskId: oldest[0].id,
      cta: 'Ver la más vieja',
    })
  }
  const staleWork = open.filter((x) => x.stage === 'en_trabajo' && x.assignee_id === me.id && ago(touched(x)) >= 7)
  if (staleWork.length) {
    tips.push({
      id: `stale-work-${staleWork.map((x) => x.id).join('.').slice(0, 60)}`,
      text: `${list(staleWork.map((x) => x.title))} ${plural(staleWork.length, 'lleva', 'llevan')} más de una semana En trabajo sin cambios. Si está trabada, marcala como bloqueada y anotá por qué.`,
      taskId: staleWork[0].id,
      cta: 'Abrir',
    })
  }
  const waitingReview = open.filter((x) => x.stage === 'revision' && x.reviewer_id === me.id && ago(touched(x)) >= 2)
  if (waitingReview.length) {
    tips.push({
      id: `review-${waitingReview.map((x) => x.id).join('.').slice(0, 60)}`,
      text: `${list(waitingReview.map((x) => x.title))} ${plural(waitingReview.length, 'espera', 'esperan')} tu revisión hace más de dos días.`,
      taskId: waitingReview[0].id,
      cta: 'Revisar',
    })
  }

  // Lo mío sin fecha
  const noDate = open.filter((x) => x.assignee_id === me.id && !x.due_date)
  if (noDate.length >= 3) {
    tips.push({
      id: `nodate-${noDate.length}`,
      text: `Tenés ${noDate.length} tareas sin fecha. Ponerles una ayuda a que no se pierdan y a que te avise el día antes.`,
      to: '/mi-trabajo',
      cta: 'Ir a Mi trabajo',
    })
  }

  // Ideas viejas sin convertir
  const oldIdeas = db.ideas.filter((i) => !i.converted_task_id && ago(i.created_at) >= 21)
  if (oldIdeas.length) {
    tips.push({
      id: `ideas-${oldIdeas.length}`,
      text: `Hay ${oldIdeas.length} ${plural(oldIdeas.length, 'idea', 'ideas')} en el pizarrón hace más de tres semanas. ¿Alguna pasa a tarea o se archiva?`,
      to: '/ideas',
      cta: 'Ver ideas',
    })
  }

  // Ventas con seguimiento vencido
  const lateDeals = db.deals.filter((d) => !['ganada', 'perdida'].includes(d.status) && d.next_action_date && d.next_action_date < t)
  if (lateDeals.length) {
    tips.push({
      id: `deals-${lateDeals.map((d) => d.id).join('.').slice(0, 60)}`,
      text: `Se pasó la fecha de seguimiento de ${list(lateDeals.map((d) => d.name))} en Ventas. Un mensaje corto hoy puede cerrar la venta.`,
      to: '/ventas',
      cta: 'Ir a Ventas',
    })
  }

  // Cobros del mes sin cargar
  const month = t.slice(0, 7)
  const activeClients = db.clients.filter((c) => c.status === 'activo').length
  const thisMonthPays = db.payments.filter((p) => (p.due_date ?? p.created_at).slice(0, 7) === month)
  if (activeClients > 0 && thisMonthPays.length === 0 && Number(t.slice(8)) >= 3) {
    tips.push({ id: `pays-${month}`, text: `Todavía no hay cobros cargados para este mes y tienen ${activeClients} clientes activos.`, to: '/cobros', cta: 'Cargar cobros' })
  }

  // Agenda vacía
  const horizon = addDays(t, 14)
  const upcoming = db.events.filter((e) => localDay(e.starts_at) >= t && localDay(e.starts_at) <= horizon)
  if (upcoming.length === 0) {
    tips.push({ id: `agenda-${t.slice(0, 7)}-${Math.floor(Number(t.slice(8)) / 7)}`, text: 'No hay nada en el calendario para las próximas dos semanas. Si hay reuniones, grabaciones o visitas pactadas, cargalas y te aviso el día antes.', to: '/calendario', cta: 'Ir al calendario' })
  }

  // Secciones que no se abren hace rato
  const v = readVisits()
  if (daysFromToday(v.since) <= -10) {
    SECTIONS.forEach((s) => {
      const last = v.last[s.path]
      if (last && daysFromToday(last) > -14) return
      tips.push({ id: `section-${s.path}`, text: `Hace rato que no entrás a ${s.name}. ${s.hint}`, to: s.path, cta: `Ir a ${s.name}` })
    })
  }

  return tips.filter((tip) => !isDismissed(tip.id))
}
