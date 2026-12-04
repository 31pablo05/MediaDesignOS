import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { dueTone } from '../components/tasks/TaskCard'
import { Avatar, Badge, Card, EmptyState, Icon, PageHeader, Select } from '../components/ui'
import { daysFromToday, shortDate } from '../lib/dates'
import { AREA_LABEL, PRIORITY_LABEL, PRIORITY_STYLE, STAGE_LABEL, STAGE_STYLE, STAGES, stageLabel, TYPE_LABEL } from '../lib/labels'
import type { Task } from '../lib/types'
import { useApp } from '../state/store'

type SortKey = 'due' | 'title' | 'client' | 'stage'

export default function VistaGlobal() {
  const { db, members, member, clientName, openTask } = useApp()
  const [params] = useSearchParams()
  const [f, setF] = useState({
    client: '',
    person: '',
    area: '',
    type: '',
    stage: params.get('vencidas') ? 'abiertas' : '',
    priority: '',
    blocked: false,
    overdue: !!params.get('vencidas'),
    q: '',
  })
  const [sort, setSort] = useState<SortKey>('due')
  // En el celu los filtros quedan plegados para que se vean las tareas
  const [showFilters, setShowFilters] = useState(false)
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }))

  const rows = useMemo(() => {
    const list = db.tasks.filter((t: Task) => {
      if (f.client === '__none' ? t.client_id : f.client && t.client_id !== f.client) return false
      if (f.person && t.assignee_id !== f.person) return false
      if (f.area && t.area !== f.area) return false
      if (f.type && t.type !== f.type) return false
      if (f.stage === 'abiertas' ? t.stage === 'aprobado' : f.stage && t.stage !== f.stage) return false
      if (f.priority && t.priority !== f.priority) return false
      if (f.blocked && !t.blocked) return false
      if (f.overdue && !(t.due_date && t.stage !== 'aprobado' && daysFromToday(t.due_date) < 0)) return false
      if (f.q && !t.title.toLowerCase().includes(f.q.toLowerCase())) return false
      return true
    })
    const cmp: Record<SortKey, (a: Task, b: Task) => number> = {
      due: (a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'),
      title: (a, b) => a.title.localeCompare(b.title),
      client: (a, b) => (clientName(a.client_id) || 'zzz').localeCompare(clientName(b.client_id) || 'zzz'),
      stage: (a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage),
    }
    return list.sort(cmp[sort])
  }, [db.tasks, f, sort, clientName])

  const Th = ({ k, children }: { k?: SortKey; children: React.ReactNode }) => (
    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
      {k ? (
        <button onClick={() => setSort(k)} className={`flex items-center gap-1 ${sort === k ? 'text-[#18375d]' : ''}`}>
          {children} {sort === k && <Icon name="chevronDown" size={12} />}
        </button>
      ) : (
        children
      )}
    </th>
  )

  const anyFilter = f.client || f.person || f.area || f.type || f.stage || f.priority || f.blocked || f.overdue || f.q

  return (
    <div>
      <PageHeader title="Vista global" icon="grid" subtitle="Todo MediaDesign en un solo lugar: clientes, operación interna, ventas y administración." />

      <Card className="mb-4 p-4">
        <div className={`grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 ${showFilters ? '' : 'max-sm:[&>select]:hidden'}`}>
          <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Buscar por título…" className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-cyan-400 xl:col-span-2" />
          <Select value={f.client} onChange={(e) => set('client', e.target.value)}>
            <option value="">Todos los clientes</option>
            <option value="__none">MediaDesign (sin cliente)</option>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select value={f.person} onChange={(e) => set('person', e.target.value)}>
            <option value="">Todos</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
          <Select value={f.area} onChange={(e) => set('area', e.target.value)}>
            <option value="">Todas las áreas</option>
            {Object.entries(AREA_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Select value={f.type} onChange={(e) => set('type', e.target.value)}>
            <option value="">Todos los tipos</option>
            {Object.entries(TYPE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          <Select value={f.stage} onChange={(e) => set('stage', e.target.value)}>
            <option value="">Todas las etapas</option>
            <option value="abiertas">Abiertas (no aprobadas)</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABEL[s]}
              </option>
            ))}
          </Select>
          <Select value={f.priority} onChange={(e) => set('priority', e.target.value)}>
            <option value="">Cualquier prioridad</option>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </Select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-slate-600">
          <button onClick={() => setShowFilters((v) => !v)} className="flex items-center gap-1 font-medium text-[#18375d] sm:hidden">
            <Icon name={showFilters ? 'chevronDown' : 'chevronRight'} size={14} /> {showFilters ? 'Menos filtros' : 'Más filtros'}
          </button>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="accent-rose-600" checked={f.blocked} onChange={(e) => set('blocked', e.target.checked)} /> Solo bloqueadas
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="accent-rose-600" checked={f.overdue} onChange={(e) => set('overdue', e.target.checked)} /> Solo vencidas
          </label>
          <span className="ml-auto text-slate-400">{rows.length} tareas</span>
          {anyFilter && (
            <button onClick={() => setF({ client: '', person: '', area: '', type: '', stage: '', priority: '', blocked: false, overdue: false, q: '' })} className="font-medium text-[#18375d] hover:underline">
              Limpiar filtros
            </button>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon="grid" title="No hay tareas con esos filtros" />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px]">
                <thead className="border-b border-slate-100 bg-slate-50/70">
                  <tr>
                    <Th k="title">Tarea</Th>
                    <Th k="client">Cliente / área</Th>
                    <Th>Tipo</Th>
                    <Th>Responsable</Th>
                    <Th k="stage">Etapa</Th>
                    <Th>Prioridad</Th>
                    <Th k="due">Fecha</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((t) => (
                    <tr key={t.id} onClick={() => openTask(t.id)} className="cursor-pointer hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                          {t.blocked && <Icon name="lock" size={14} className="text-rose-500" />}
                          {t.title}
                        </p>
                        {t.blocked && <p className="text-xs text-rose-600">{t.blocked_reason}</p>}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{clientName(t.client_id) || AREA_LABEL[t.area]}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{TYPE_LABEL[t.type]}</td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2 text-sm text-slate-700">
                          <Avatar member={member(t.assignee_id)} size={24} /> {member(t.assignee_id)?.name ?? '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={STAGE_STYLE[t.stage].badge}>{stageLabel(t)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={PRIORITY_STYLE[t.priority]}>{PRIORITY_LABEL[t.priority]}</Badge>
                      </td>
                      <td className={`px-4 py-3 text-sm ${dueTone(t)}`}>{shortDate(t.due_date) || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 md:hidden">
              {rows.map((t) => (
                <button key={t.id} onClick={() => openTask(t.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left">
                  <Avatar member={member(t.assignee_id)} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-900">{t.title}</span>
                    <span className="block text-xs text-slate-500">
                      {clientName(t.client_id) || AREA_LABEL[t.area]} · {TYPE_LABEL[t.type]}
                    </span>
                    <span className="mt-1 flex gap-1.5">
                      <Badge className={t.blocked ? 'bg-rose-100 text-rose-700' : STAGE_STYLE[t.stage].badge}>{t.blocked ? 'Bloqueada' : stageLabel(t)}</Badge>
                    </span>
                  </span>
                  <span className={`text-xs ${dueTone(t)}`}>{shortDate(t.due_date)}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
