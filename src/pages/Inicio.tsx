import { Link } from 'react-router-dom'
import { BriefingCard } from '../components/assistant/Assistant'
import { CoachCard, UpcomingCard } from '../components/assistant/Proactive'
import { messagePreview } from '../lib/messages'
import { TaskRow } from '../components/tasks/TaskCard'
import { Avatar, Badge, BrandMonitor, Button, Card, CardHeader, EmptyState, Icon } from '../components/ui'
import { clientTone } from '../lib/clientColor'
import { addDays, daysFromToday, localDay, longToday, money, relativeTime, shortDate, timeOf, today } from '../lib/dates'
import { EVENT_DOT, EVENT_LABEL } from '../lib/labels'
import type { Member } from '../lib/types'
import { useApp } from '../state/store'
import { WipMeter } from './Equipo'

export default function Inicio() {
  const { db, me, userId, member, openTask, clientName, members, lastSeen, actions } = useApp()
  const t = today()
  const open = db.tasks.filter((x) => x.stage !== 'aprobado')

  const mine = open.filter((x) => x.assignee_id === userId)
  const mineToday = mine.filter((x) => x.due_date && daysFromToday(x.due_date) <= 0).length
  const mineNoDate = mine.filter((x) => !x.due_date).length
  const toReview = db.tasks.filter((x) => x.stage === 'revision' && x.reviewer_id === userId)
  const free = open.filter((x) => !x.assignee_id)
  const overdue = open.filter((x) => x.due_date && daysFromToday(x.due_date) < 0)
  const requests = open.filter((x) => x.assignee_id === userId && x.requested_by)

  const attention = [...toReview, ...open.filter((x) => x.blocked), ...overdue, ...open.filter((x) => x.due_date === t && x.priority === 'alta')].filter(
    (x, i, arr) => arr.findIndex((y) => y.id === x.id) === i,
  )
  const inbox = open.filter((x) => !x.client_id && !x.project_id && !x.deal_id && !x.assignee_id && !x.due_date)

  const weekEnd = addDays(t, 7)
  const inWeek = (d: string) => d >= t && d <= weekEnd
  const agenda = [
    ...db.events.filter((e) => inWeek(localDay(e.starts_at))).map((e) => ({ key: e.id, day: localDay(e.starts_at), time: timeOf(e.starts_at), title: e.title, sub: `${EVENT_LABEL[e.type]}${e.location ? ' · ' + e.location : ''}`, dot: EVENT_DOT[e.type], onClick: undefined as undefined | (() => void) })),
    ...db.tasks
      .filter((x) => x.output_status === 'programado' && x.scheduled_at && inWeek(localDay(x.scheduled_at)))
      .map((x) => ({ key: `p-${x.id}`, day: localDay(x.scheduled_at!), time: timeOf(x.scheduled_at!), title: x.title, sub: `Publicación · ${clientName(x.client_id) || 'MediaDesign'}`, dot: 'bg-[#ff00ff]', onClick: () => openTask(x.id) })),
    ...open
      .filter((x) => x.due_date && inWeek(x.due_date))
      .map((x) => ({ key: `d-${x.id}`, day: x.due_date!, time: '', title: x.title, sub: `Entrega · ${clientName(x.client_id) || 'MediaDesign'} · ${member(x.assignee_id)?.name ?? 'Libre'}`, dot: 'bg-amber-400', onClick: () => openTask(x.id) })),
  ].sort((a, b) => (a.day + (a.time || '99')).localeCompare(b.day + (b.time || '99')))

  const activity = [...db.activity_log].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8)
  const newCount = db.activity_log.filter((a) => a.created_at > lastSeen && a.user_id !== userId).length
  const followUps = db.deals
    .filter((d) => !['ganada', 'perdida'].includes(d.status) && d.next_action_date && daysFromToday(d.next_action_date) <= 2)
    .sort((a, b) => a.next_action_date!.localeCompare(b.next_action_date!))
  const month = t.slice(0, 7)
  const pendingPay = db.payments.filter((p) => p.status === 'pending' && ((p.due_date ?? '').slice(0, 7) <= month))
  const overduePay = pendingPay.filter((p) => p.due_date && daysFromToday(p.due_date) < 0)
  const paidMonth = db.payments.filter((p) => p.status === 'paid' && (p.paid_at ?? '').slice(0, 7) === month)
  // Lo que vence este mes: cuánto ya se cobró de eso
  const dueMonth = db.payments.filter((p) => (p.due_date ?? '').slice(0, 7) === month)
  const dueMonthTotal = dueMonth.reduce((a, p) => a + Number(p.amount), 0)
  const dueMonthPaid = dueMonth.filter((p) => p.status === 'paid').reduce((a, p) => a + Number(p.amount), 0)
  const pinned = db.messages.filter((m) => m.pinned)
  const lastMsgs = [...db.messages].filter((m) => !m.pinned).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3)

  const stats = [
    { label: 'Mis tareas abiertas', value: mine.length, sub: `${mineToday} para hoy · ${mineNoDate} sin fecha`, icon: 'check', tone: 'bg-cyan-50 text-cyan-700', to: '/mi-trabajo', warn: mineNoDate > 0 },
    { label: 'Esperan tu revisión', value: toReview.length, sub: 'Aprobar o pedir cambios', icon: 'eye', tone: 'bg-amber-50 text-amber-600', to: '/mi-trabajo?tab=revision', warn: false },
    { label: 'Libres para tomar', value: free.length, sub: 'En el tablero del equipo', icon: 'inbox', tone: 'bg-fuchsia-50 text-fuchsia-600', to: '/equipo', warn: false },
    { label: 'Vencidas', value: overdue.length, sub: overdue.length ? 'Requieren atención' : 'Todo al día', icon: 'alert', tone: 'bg-rose-50 text-rose-600', to: '/vista-global?vencidas=1', warn: overdue.length > 0 },
  ]

  return (
    <div className="space-y-5">
      <section className="theme-fixed relative overflow-hidden rounded-3xl bg-[#0b1626] px-6 py-5 text-white sm:px-8">
        <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-52 h-56 w-56 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="relative flex items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300">{longToday()}</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Hola, {me.name} 👋</h1>
            <p className="mt-1 text-sm text-slate-300">
              {newCount > 0 ? (
                <>
                  Hay <b className="text-cyan-300">{newCount} novedad{newCount > 1 ? 'es' : ''}</b> desde tu última visita.
                </>
              ) : (
                'Esto es lo más importante para hoy en MediaDesign.'
              )}
            </p>
          </div>
          <BrandMonitor className="hidden h-28 w-auto shrink-0 drop-shadow-[0_10px_25px_rgba(0,0,0,0.45)] md:block" />
        </div>
      </section>

      <BriefingCard />

      <UpcomingCard />

      <CoachCard />

      {requests.length > 0 && (
        <Card className="border-fuchsia-200 bg-fuchsia-50/60 p-4">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-fuchsia-900">
            <Icon name="bell" size={16} /> Te piden tareas para ayudarte
          </p>
          <div className="space-y-2">
            {requests.map((x) => (
              <div key={x.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-white px-3 py-2.5">
                <Avatar member={member(x.requested_by)} size={28} />
                <button onClick={() => openTask(x.id)} className="min-w-0 flex-1 text-left text-sm">
                  <b>{member(x.requested_by)?.name}</b> quiere tomar <span className="font-medium">“{x.title}”</span>
                </button>
                <Button size="sm" variant="success" onClick={() => actions.respondRequest(x, true)}>
                  Pasársela
                </Button>
                <Button size="sm" variant="secondary" onClick={() => actions.respondRequest(x, false)}>
                  Me la quedo
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:shadow-md">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${s.tone}`}>
              <Icon name={s.icon} size={20} />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold leading-tight text-slate-900">{s.value}</span>
              <span className="block truncate text-sm font-medium text-slate-700">{s.label}</span>
              <span className={`block truncate text-xs ${s.warn ? 'text-amber-600' : 'text-slate-400'}`}>{s.sub}</span>
            </span>
          </Link>
        ))}
      </div>

      <TeamNow members={members} free={free.length} />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card>
            <CardHeader title="Necesitan atención" icon="alert" count={attention.length} action={<Link to="/vista-global" className="text-sm font-medium text-[#18375d] hover:underline">Ver todas →</Link>} />
            {attention.length === 0 ? (
              <p className="flex items-center gap-2 px-5 py-4 text-sm text-slate-500">
                <Icon name="check" size={16} className="text-emerald-500" /> Nada urgente: no hay bloqueadas, vencidas ni esperando tu revisión.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">{attention.slice(0, 7).map((x) => <TaskRow key={x.id} task={x} />)}</div>
            )}
          </Card>

          {inbox.length > 0 && (
            <Card>
              <CardHeader title="Inbox — sin organizar" icon="inbox" count={inbox.length} />
              <div className="divide-y divide-slate-100">{inbox.slice(0, 6).map((x) => <TaskRow key={x.id} task={x} />)}</div>
            </Card>
          )}

          <Card>
            <CardHeader title="Actividad reciente" icon="clock" action={newCount > 0 ? <Badge className="bg-cyan-100 text-cyan-800">{newCount} nueva{newCount > 1 ? 's' : ''}</Badge> : undefined} />
            {activity.length === 0 ? (
              <EmptyState icon="clock" title="Sin actividad todavía" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {activity.map((a) => {
                  const isNew = a.created_at > lastSeen && a.user_id !== userId
                  return (
                    <li key={a.id}>
                      <button onClick={() => a.entity_type === 'task' && db.tasks.some((x) => x.id === a.entity_id) && openTask(a.entity_id)} className={`flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-slate-50 ${isNew ? 'bg-cyan-50/50' : ''}`}>
                        <Avatar member={member(a.user_id)} size={30} />
                        <span className="min-w-0 flex-1 text-sm">
                          <span className="text-slate-800">
                            <b>{member(a.user_id)?.name ?? 'El cliente'}</b> {a.user_id ? a.action : a.action.replace(/^el cliente /, '')} <span className="text-slate-600">“{String(a.metadata?.title ?? '')}”</span>
                          </span>
                          <span className="block text-xs text-slate-400">{relativeTime(a.created_at)}</span>
                        </span>
                        {isNew && <Badge className="bg-cyan-400 text-[#0b1626]">Nuevo</Badge>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Próximos 7 días" icon="calendar" action={<Link to="/calendario" className="text-sm font-medium text-[#18375d] hover:underline">Calendario →</Link>} />
            {agenda.length === 0 ? (
              <p className="px-5 py-4 text-sm text-slate-500">Semana tranquila: sin eventos, publicaciones ni entregas.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {agenda.slice(0, 9).map((u) => (
                  <li key={u.key}>
                    <button onClick={u.onClick} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-slate-50">
                      <div className="w-14 shrink-0 text-xs">
                        <p className="font-semibold text-slate-800">{shortDate(u.day)}</p>
                        <p className="text-slate-400">{u.time || '—'}</p>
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

          <Card>
            <CardHeader title="Canal del equipo" icon="message" action={<Link to="/canal" className="text-sm font-medium text-[#18375d] hover:underline">Abrir →</Link>} />
            <div className="space-y-3 px-5 py-4">
              {pinned.map((m) => (
                <p key={m.id} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
                  📌 {messagePreview(m)}
                </p>
              ))}
              {lastMsgs.length === 0 && <p className="text-sm text-slate-500">Todavía no hay mensajes.</p>}
              {lastMsgs.map((m) => (
                <div key={m.id} className="flex gap-2.5">
                  <Avatar member={member(m.author_id)} size={24} />
                  <p className="min-w-0 text-sm text-slate-700">
                    <b>{member(m.author_id)?.name}:</b> <span className="line-clamp-2">{messagePreview(m)}</span>
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Seguimientos de ventas" icon="deal" action={<Link to="/ventas" className="text-sm font-medium text-[#18375d] hover:underline">Ventas →</Link>} />
            {followUps.length === 0 ? (
              <p className="px-5 py-4 text-sm text-slate-500">No hay contactos pendientes para estos días.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {followUps.slice(0, 5).map((d) => {
                  const late = daysFromToday(d.next_action_date!) < 0
                  return (
                    <li key={d.id} className="px-5 py-2.5">
                      <p className="flex items-center justify-between gap-2 text-sm font-medium text-slate-800">
                        <span className="truncate">{d.name}</span>
                        <span className={`shrink-0 text-xs ${late ? 'font-semibold text-rose-600' : 'text-amber-600'}`}>{shortDate(d.next_action_date)}</span>
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {d.next_action} · {member(d.owner_id)?.name}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Link to="/cobros" className="block rounded-2xl border border-slate-200/80 bg-white p-5 transition hover:shadow-md">
            <p className="flex items-center gap-2 font-semibold text-slate-900">
              <Icon name="money" size={17} className="text-slate-500" /> Cobros del mes
            </p>
            {dueMonthTotal > 0 && (
              <div className="mt-2">
                <p className="text-sm text-slate-600">
                  Este mes: cobrado <b className="text-emerald-700">{money(dueMonthPaid)}</b> de <b className="text-slate-800">{money(dueMonthTotal)}</b>
                </p>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" title={`${Math.round((dueMonthPaid / dueMonthTotal) * 100)}% de lo que vence este mes`}>
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (dueMonthPaid / dueMonthTotal) * 100)}%` }} />
                </div>
              </div>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-emerald-50 py-2">
                <p className="text-sm font-bold text-emerald-700">{money(paidMonth.reduce((a, p) => a + Number(p.amount), 0))}</p>
                <p className="text-[11px] text-emerald-700/80">cobrado</p>
              </div>
              <div className="rounded-xl bg-amber-50 py-2">
                <p className="text-sm font-bold text-amber-700">{money(pendingPay.reduce((a, p) => a + Number(p.amount), 0))}</p>
                <p className="text-[11px] text-amber-700/80">pendiente</p>
              </div>
              <div className="rounded-xl bg-rose-50 py-2">
                <p className="text-sm font-bold text-rose-700">{overduePay.length}</p>
                <p className="text-[11px] text-rose-700/80">vencidos</p>
              </div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}

/** Qué está haciendo cada uno ahora mismo. */
function TeamNow({ members, free }: { members: Member[]; free: number }) {
  const { db, userId, online, openTask, clientName } = useApp()
  const people = [...members].sort((a, b) => (a.id === userId ? -1 : b.id === userId ? 1 : 0))
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <Icon name="users" size={17} className="text-slate-500" /> Equipo ahora
        </h2>
        <Link to="/equipo" className="text-sm font-medium text-[#18375d] hover:underline">
          Tablero del equipo ({free} libre{free === 1 ? '' : 's'}) →
        </Link>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {people.map((m) => {
          const tasks = db.tasks.filter((x) => x.assignee_id === m.id && x.stage !== 'aprobado')
          const working = tasks.filter((x) => x.stage === 'en_trabajo')
          const pending = tasks.filter((x) => x.stage === 'pendiente').length
          const review = tasks.filter((x) => x.stage === 'revision').length
          const late = tasks.filter((x) => x.due_date && daysFromToday(x.due_date) < 0).length
          return (
            <Card key={m.id} className="p-4">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Avatar member={m} size={44} />
                  {online.includes(m.id) && <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {m.name} {m.id === userId && <span className="text-xs font-normal text-slate-400">(vos)</span>}
                  </p>
                  <WipMeter count={working.length} />
                </div>
                <div className="hidden text-right text-xs text-slate-500 sm:block">
                  <p>{pending} pendientes</p>
                  <p>{review} en revisión</p>
                  {late > 0 && <p className="font-semibold text-rose-600">{late} vencidas</p>}
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {working.length === 0 && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-400">No está trabajando en nada ahora.</p>}
                {working.map((x) => (
                  <button key={x.id} onClick={() => openTask(x.id)} className="flex w-full items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-left hover:bg-cyan-50">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${clientTone(clientName(x.client_id)).dot}`} />
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{x.title}</span>
                    <span className="shrink-0 text-xs text-slate-400">{clientName(x.client_id) || 'MediaDesign'}</span>
                  </button>
                ))}
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}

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
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl font-black tracking-tight ${clientTone(name).solid}`} style={{ width: size, height: size, fontSize: size * (initials.length > 2 ? 0.3 : 0.36) }}>
      {initials}
    </span>
  )
}
