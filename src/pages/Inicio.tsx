import { Link } from 'react-router-dom'
import { TaskRow } from '../components/tasks/TaskCard'
import { Avatar, Badge, Card, CardHeader, EmptyState, Icon } from '../components/ui'
import { addDays, daysFromToday, localDay, longToday, money, relativeTime, shortDate, timeOf, today } from '../lib/dates'
import { DEAL_LABEL, DEAL_STYLE, EVENT_DOT, EVENT_LABEL, outputLabel } from '../lib/labels'
import { useApp } from '../state/store'

export default function Inicio() {
  const { db, me, userId, member, openTask, clientName } = useApp()
  const t = today()
  const open = db.tasks.filter((x) => x.stage !== 'aprobado')

  const mineToday = open.filter((x) => x.assignee_id === userId && x.due_date && daysFromToday(x.due_date) <= 0)
  const mineInProgress = open.filter((x) => x.assignee_id === userId && x.stage === 'en_trabajo').length
  const toReview = db.tasks.filter((x) => x.stage === 'revision' && x.reviewer_id === userId)
  const overdue = open.filter((x) => x.due_date && daysFromToday(x.due_date) < 0)
  const pubToday = db.tasks.filter((x) => x.output_status === 'programado' && !!x.scheduled_at && localDay(x.scheduled_at) === t)

  const attention = [
    ...toReview,
    ...open.filter((x) => x.blocked),
    ...overdue,
    ...open.filter((x) => x.due_date === t && x.priority === 'alta'),
  ].filter((x, i, arr) => arr.findIndex((y) => y.id === x.id) === i)

  const inbox = db.tasks.filter((x) => !x.client_id && !x.project_id && !x.deal_id && !x.assignee_id && x.stage !== 'aprobado')

  const weekEnd = addDays(t, 7)
  const upcoming = [
    ...db.events.filter((e) => localDay(e.starts_at) >= t && localDay(e.starts_at) <= weekEnd).map((e) => ({ key: e.id, when: e.starts_at, title: e.title, sub: `${EVENT_LABEL[e.type]}${e.location ? ' · ' + e.location : ''}`, dot: EVENT_DOT[e.type], onClick: undefined as undefined | (() => void) })),
    ...db.tasks
      .filter((x) => x.output_status === 'programado' && !!x.scheduled_at && localDay(x.scheduled_at) >= t && localDay(x.scheduled_at) <= weekEnd)
      .map((x) => ({ key: x.id, when: x.scheduled_at!, title: x.title, sub: `Publicación · ${clientName(x.client_id) || 'MediaDesign'}`, dot: 'bg-[#ff00ff]', onClick: () => openTask(x.id) })),
  ].sort((a, b) => a.when.localeCompare(b.when))

  const activity = [...db.activity_log].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 7)
  const activeDeals = db.deals.filter((d) => !['ganada', 'perdida'].includes(d.status))
  const activeClients = db.clients.filter((c) => c.status === 'activo')

  const stats = [
    { label: 'Mis tareas para hoy', value: mineToday.length, sub: `${mineInProgress} en curso`, icon: 'check', tone: 'bg-cyan-50 text-cyan-700', to: '/mi-trabajo' },
    { label: 'Esperan tu revisión', value: toReview.length, sub: 'Para aprobar o pedir cambios', icon: 'eye', tone: 'bg-amber-50 text-amber-600', to: '/mi-trabajo?tab=revision' },
    { label: 'Publicaciones hoy', value: pubToday.length, sub: 'Programadas para hoy', icon: 'megaphone', tone: 'bg-fuchsia-50 text-fuchsia-600', to: '/calendario' },
    { label: 'Vencidas', value: overdue.length, sub: overdue.length ? 'Requieren atención' : 'Todo al día', icon: 'alert', tone: 'bg-rose-50 text-rose-600', to: '/vista-global?vencidas=1' },
  ]

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-[#0b1626] px-6 py-7 text-white sm:px-9 sm:py-9">
        <div className="pointer-events-none absolute -right-10 -top-24 h-72 w-72 rounded-full bg-cyan-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-40 h-64 w-64 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">{longToday()}</p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">Hola, {me.name} 👋</h1>
            <p className="mt-2 text-slate-300">Esto es lo más importante para hoy en MediaDesign.</p>
          </div>
          <p className="hidden text-right text-2xl font-black uppercase leading-[0.95] tracking-tight text-white/90 md:block">
            Ideas
            <br />
            Contenido
            <br />
            <span className="bg-gradient-to-r from-cyan-300 to-fuchsia-400 bg-clip-text text-transparent">Marcas que crecen.</span>
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className="group rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:shadow-md sm:p-5">
            <div className="flex items-start justify-between">
              <span className={`grid h-11 w-11 place-items-center rounded-xl ${s.tone}`}>
                <Icon name={s.icon} size={21} />
              </span>
              <Icon name="chevronRight" size={16} className="text-slate-300 group-hover:text-slate-500" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">{s.value}</p>
            <p className="text-sm font-medium text-slate-700">{s.label}</p>
            <p className="text-xs text-slate-400">{s.sub}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Necesitan atención" icon="alert" count={attention.length} action={<Link to="/vista-global" className="text-sm font-medium text-[#18375d] hover:underline">Ver todas →</Link>} />
          {attention.length === 0 ? (
            <EmptyState icon="check" title="Nada urgente" text="No hay tareas bloqueadas, vencidas ni esperando tu revisión." />
          ) : (
            <div className="divide-y divide-slate-100">{attention.slice(0, 7).map((x) => <TaskRow key={x.id} task={x} />)}</div>
          )}
        </Card>

        <Card>
          <CardHeader title="Próximos 7 días" icon="calendar" action={<Link to="/calendario" className="text-sm font-medium text-[#18375d] hover:underline">Calendario →</Link>} />
          {upcoming.length === 0 ? (
            <EmptyState icon="calendar" title="Semana tranquila" text="No hay eventos ni publicaciones programadas." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.slice(0, 7).map((u) => (
                <li key={u.key}>
                  <button onClick={u.onClick} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50">
                    <div className="w-14 shrink-0 text-xs">
                      <p className="font-semibold text-slate-800">{shortDate(localDay(u.when))}</p>
                      <p className="text-slate-400">{timeOf(u.when)}</p>
                    </div>
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${u.dot}`} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-800">{u.title}</span>
                      <span className="block truncate text-xs text-slate-500">{u.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="Inbox — sin organizar" icon="inbox" count={inbox.length} />
          {inbox.length === 0 ? (
            <EmptyState icon="inbox" title="Inbox vacío" text="Capturá algo rápido con Ctrl + K y aparece acá hasta que lo organices." />
          ) : (
            <div className="divide-y divide-slate-100">{inbox.slice(0, 6).map((x) => <TaskRow key={x.id} task={x} />)}</div>
          )}
        </Card>

        <Card>
          <CardHeader title="Actividad reciente" icon="clock" />
          {activity.length === 0 ? (
            <EmptyState icon="clock" title="Sin actividad todavía" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {activity.map((a) => (
                <li key={a.id}>
                  <button onClick={() => a.entity_type === 'task' && db.tasks.some((x) => x.id === a.entity_id) && openTask(a.entity_id)} className="flex w-full gap-3 px-5 py-3 text-left hover:bg-slate-50">
                    <Avatar member={member(a.user_id)} size={30} />
                    <span className="min-w-0 text-sm">
                      <span className="text-slate-800">
                        <b>{member(a.user_id)?.name}</b> {a.action} <span className="text-slate-600">“{String(a.metadata?.title ?? '')}”</span>
                      </span>
                      <span className="block text-xs text-slate-400">{relativeTime(a.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2 xl:col-span-1">
          <Card>
            <CardHeader title="Ventas en curso" icon="deal" action={<Link to="/ventas" className="text-sm font-medium text-[#18375d] hover:underline">Ver →</Link>} />
            <ul className="divide-y divide-slate-100">
              {activeDeals.slice(0, 4).map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-800">{d.name}</span>
                    <span className="block text-xs text-slate-500">{money(d.estimated_value)}</span>
                  </span>
                  <Badge className={DEAL_STYLE[d.status]}>{DEAL_LABEL[d.status]}</Badge>
                </li>
              ))}
              {activeDeals.length === 0 && <li className="px-5 py-4 text-sm text-slate-400">Sin oportunidades abiertas.</li>}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Clientes activos" icon="users" action={<Link to="/clientes" className="text-sm font-medium text-[#18375d] hover:underline">Ver →</Link>} />
            <ul className="divide-y divide-slate-100">
              {activeClients.slice(0, 5).map((c) => {
                const n = db.tasks.filter((x) => x.client_id === c.id && x.stage !== 'aprobado').length
                return (
                  <li key={c.id}>
                    <Link to={`/clientes/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                      <ClientLogo name={c.name} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{c.name}</span>
                      <span className="text-xs text-slate-400">{n} abiertas</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Card>
          {pubToday.length > 0 && (
            <Card>
              <CardHeader title="Publicaciones de hoy" icon="megaphone" />
              <ul className="divide-y divide-slate-100">
                {pubToday.map((x) => (
                  <li key={x.id}>
                    <button onClick={() => openTask(x.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{x.title}</span>
                      <Badge className="bg-fuchsia-100 text-fuchsia-700">{outputLabel(x.type, x.output_status)} {x.scheduled_at && timeOf(x.scheduled_at)}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

const LOGO_TONES = ['bg-[#18375d] text-white', 'bg-cyan-400 text-[#0b1626]', 'bg-[#0b1626] text-white', 'bg-fuchsia-500 text-white', 'bg-amber-400 text-[#0b1626]', 'bg-emerald-500 text-white']

export function ClientLogo({ name, size = 36 }: { name: string; size?: number }) {
  const clean = name.replace(/\s[—–-].*$/, '').trim()
  const first = clean.split(/\s+/)[0] ?? ''
  const initials = /^[A-ZÁÉÍÓÚÑ]{2,4}$/.test(first)
    ? first
    : clean
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
  const tone = LOGO_TONES[name.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % LOGO_TONES.length]
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl font-black tracking-tight ${tone}`} style={{ width: size, height: size, fontSize: size * (initials.length > 2 ? 0.3 : 0.36) }}>
      {initials}
    </span>
  )
}
