import { useMemo, useState } from 'react'
import { daysFromToday } from '../../lib/dates'
import { STAGE_LABEL, STAGE_STYLE, STAGES } from '../../lib/labels'
import type { Stage, Task } from '../../lib/types'
import { useApp, type TaskDraft } from '../../state/store'
import TaskCard from '../tasks/TaskCard'
import { Avatar, Icon } from '../ui'

type Quick = 'todas' | 'mias' | 'bloqueadas' | 'urgentes'

export default function KanbanBoard({ tasks, newDefaults, showClient = true }: { tasks: Task[]; newDefaults?: TaskDraft; showClient?: boolean }) {
  const { actions, newTask, userId, members } = useApp()
  const [quick, setQuick] = useState<Quick>('todas')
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

  const byStage = (s: Stage) =>
    visible
      .filter((t) => t.stage === s)
      .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))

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
          const items = byStage(stage)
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
                  <span className="rounded-full bg-white px-2 text-xs font-medium text-slate-500">{items.length}</span>
                </h3>
                {stage === 'pendiente' && (
                  <button onClick={() => newTask(newDefaults)} className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-800" title="Nueva tarea">
                    <Icon name="plus" size={17} />
                  </button>
                )}
              </header>
              <div className="flex min-h-24 flex-1 flex-col gap-2.5">
                {items.map((t) => (
                  <TaskCard key={t.id} task={t} draggable showClient={showClient} />
                ))}
                {items.length === 0 && <p className="rounded-xl border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-400">Arrastrá tareas acá</p>}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
