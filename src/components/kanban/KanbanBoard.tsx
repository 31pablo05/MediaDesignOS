import { useMemo, useState } from 'react'
import { daysFromToday, relativeTime } from '../../lib/dates'
import { taskDoneAt } from '../../lib/taskDone'
import { STAGE_LABEL, STAGE_STYLE, STAGES } from '../../lib/labels'
import type { Stage, Task } from '../../lib/types'
import { useApp, type TaskDraft } from '../../state/store'
import TaskCard from '../tasks/TaskCard'
import { Avatar, Button, Icon } from '../ui'

type Quick = 'todas' | 'mias' | 'bloqueadas' | 'urgentes'

export default function KanbanBoard({ tasks, newDefaults, showClient = true }: { tasks: Task[]; newDefaults?: TaskDraft; showClient?: boolean }) {
  const { actions, newTask, userId, members, member, openTask, db } = useApp()
  const [quick, setQuick] = useState<Quick>('todas')
  const [allDone, setAllDone] = useState(false)
  const [person, setPerson] = useState<string | null>(null)
  const [over, setOver] = useState<Stage | null>(null)

  const visible = useMemo(() => {
    return tasks.filter((t) => {
      if (person && t.assignee_id !== person) return false
      if (quick === 'mias') return t.assignee_id === userId || (t.stage === 'revision' && t.reviewer_id === userId)
      if (quick === 'bloqueadas') return t.blocked
      if (quick === 'urgentes') return t.priority === 'alta' || (!!t.due_date && t.stage !== 'aprobado' && daysFromToday(t.due_date) <= 0)
      return true
    })
  }, [tasks, quick, person, userId])

  const doneAt = (t: Task) => taskDoneAt(db.task_reviews, t)
  const byStage = (s: Stage) =>
    s === 'aprobado'
      ? visible.filter((t) => t.stage === s).sort((a, b) => doneAt(b).localeCompare(doneAt(a)))
      : visible.filter((t) => t.stage === s).sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
  // En Aprobado se muestran las de las últimas 2 semanas; el resto, a pedido
  const recentLimit = new Date(Date.now() - 14 * 864e5).toISOString()

  /** Botón del próximo paso según la etapa y quién mira: así no hace falta arrastrar. */
  const nextStep = (t: Task) => {
    const mineToDo = t.assignee_id === userId
    const other = member(t.assignee_id)?.name
    switch (t.stage) {
      case 'pendiente':
        if (t.assignee_id && !mineToDo) return <span className="text-xs text-slate-400">Le toca a {other}</span>
        return (
          <Button size="sm" variant="secondary" onClick={() => actions.moveTask(t, 'en_trabajo')}>
            <Icon name="arrowRight" size={13} /> {t.assignee_id ? 'Empezar' : 'Tomar y empezar'}
          </Button>
        )
      case 'en_trabajo':
        if (!mineToDo) return <span className="text-xs text-sky-700">Trabajando: {other ?? '—'}</span>
        return t.requires_review ? (
          <Button size="sm" onClick={() => actions.sendToReview(t)}>
            <Icon name="send" size={13} /> Enviar a revisión
          </Button>
        ) : (
          <Button size="sm" variant="success" onClick={() => actions.complete(t)}>
            <Icon name="check" size={13} /> Completar
          </Button>
        )
      case 'revision':
        if (t.reviewer_id !== userId) return <span className="text-xs text-amber-700">Esperando la revisión de {member(t.reviewer_id)?.name ?? '—'}</span>
        return (
          <>
            <Button size="sm" onClick={() => openTask(t.id)}>
              <Icon name="eye" size={13} /> Revisar
            </Button>
            <Button size="sm" variant="success" onClick={() => actions.approve(t)}>
              <Icon name="check" size={13} /> Aprobar
            </Button>
          </>
        )
      case 'aprobado': {
        const approver = t.requires_review ? member(t.reviewer_id)?.name : null
        return (
          <span className="flex items-center gap-1 text-xs text-emerald-700">
            <Icon name="check" size={13} /> {approver ? `Aprobó ${approver}` : 'Completada'} · {relativeTime(doneAt(t))}
          </span>
        )
      }
    }
  }

  const chips: { v: Quick; label: string }[] = [
    { v: 'todas', label: 'Todas' },
    { v: 'mias', label: 'Mis tareas' },
    { v: 'urgentes', label: 'Urgentes' },
    { v: 'bloqueadas', label: 'Bloqueadas' },
  ]

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {chips.map((c) => (
          <button
            key={c.v}
            onClick={() => setQuick(c.v)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              quick === c.v ? 'border-[#0b1626] bg-[#0b1626] text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            }`}
          >
            {c.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-slate-200" />
        {members.map((m) => (
          <button
            key={m.id}
            onClick={() => setPerson(person === m.id ? null : m.id)}
            className={`rounded-full transition ${person === m.id ? 'ring-2 ring-cyan-400 ring-offset-2' : person ? 'opacity-40' : ''}`}
            title={`Ver solo tareas de ${m.name}`}
          >
            <Avatar member={m} size={28} />
          </button>
        ))}
      </div>

      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-4 xl:overflow-visible">
        {STAGES.map((stage) => {
          const all = byStage(stage)
          const items = stage === 'aprobado' && !allDone ? all.filter((t) => doneAt(t) >= recentLimit) : all
          const hidden = all.length - items.length
          return (
            <section
              key={stage}
              onDragOver={(e) => {
                e.preventDefault()
                setOver(stage)
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault()
                setOver(null)
                const id = e.dataTransfer.getData('text/task-id')
                const task = tasks.find((t) => t.id === id)
                if (task) actions.moveTask(task, stage)
              }}
              className={`flex w-[82vw] max-w-[340px] shrink-0 snap-start flex-col rounded-2xl p-3 transition sm:w-[300px] xl:w-auto xl:max-w-none ${STAGE_STYLE[stage].column} ${
                over === stage ? 'ring-2 ring-cyan-300' : ''
              }`}
            >
              <header className="mb-3 flex items-center justify-between px-1">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <span className={`h-2.5 w-2.5 rounded-full ${STAGE_STYLE[stage].dot}`} />
                  {stage === 'aprobado' ? 'Aprobado / Completado' : STAGE_LABEL[stage]}
                  <span className="rounded-full bg-white px-2 text-xs font-medium text-slate-500">{all.length}</span>
                </h3>
                {stage === 'pendiente' && (
                  <button onClick={() => newTask(newDefaults)} className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-800" title="Nueva tarea">
                    <Icon name="plus" size={17} />
                  </button>
                )}
              </header>
              <div className="flex min-h-24 flex-1 flex-col gap-2.5">
                {items.map((t) => (
                  <TaskCard key={t.id} task={t} draggable={stage !== 'aprobado'} showClient={showClient} footer={nextStep(t)} />
                ))}
                {items.length === 0 && <p className="rounded-xl border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-400">{stage === 'aprobado' && hidden ? 'Nada en las últimas 2 semanas' : 'Nada por ahora'}</p>}
                {stage === 'aprobado' && (hidden > 0 || allDone) && (
                  <button onClick={() => setAllDone((v) => !v)} className="rounded-lg py-1.5 text-xs font-medium text-emerald-700 hover:bg-white/60">
                    {allDone ? 'Mostrar solo las últimas 2 semanas' : `Ver ${hidden} más antigua${hidden === 1 ? '' : 's'}`}
                  </button>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
