import { daysFromToday, shortDate } from '../../lib/dates'
import { outputLabel, PRIORITY_STYLE, STAGE_STYLE, stageLabel, TYPE_LABEL } from '../../lib/labels'
import type { Task } from '../../lib/types'
import { useApp } from '../../state/store'
import type { ReactNode } from 'react'
import { clientTone } from '../../lib/clientColor'
import { Avatar, Badge, Icon } from '../ui'

export function dueTone(task: Task): string {
  if (!task.due_date || task.stage === 'aprobado') return 'text-slate-500'
  const d = daysFromToday(task.due_date)
  if (d < 0) return 'text-rose-600 font-semibold'
  if (d === 0) return 'text-amber-600 font-semibold'
  return 'text-slate-500'
}

export default function TaskCard({ task, draggable, showClient = true, footer }: { task: Task; draggable?: boolean; showClient?: boolean; footer?: ReactNode }) {
  const { openTask, member, clientName, db } = useApp()
  const comments = db.comments.filter((c) => c.task_id === task.id).length
  const pieces = db.task_files.filter((f) => f.task_id === task.id && f.version === task.current_version)
  const hasVideo = pieces.some((f) => f.kind === 'video')
  const client = clientName(task.client_id)
  return (
    <article
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/task-id', task.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onClick={() => openTask(task.id)}
      className={`group cursor-pointer rounded-xl border bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition hover:-translate-y-px hover:shadow-md ${
        task.blocked ? 'border-rose-200' : 'border-slate-200/80'
      } ${task.priority === 'alta' && task.stage !== 'aprobado' ? 'shadow-[inset_3px_0_0_#f43f5e]' : ''}`}
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold leading-snug text-slate-900">{task.title}</h3>
        {task.current_version > 1 && <Badge className="bg-violet-100 text-violet-700">v{task.current_version}</Badge>}
      </div>
      <p className="mb-2.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
        {showClient && <span className={`h-2 w-2 shrink-0 rounded-full ${clientTone(client).dot}`} />}
        <span className="truncate">
          {showClient && (client || 'MediaDesign')} {showClient && '·'} {TYPE_LABEL[task.type]}
        </span>
      </p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {task.blocked && (
          <Badge className="bg-rose-100 text-rose-700">
            <Icon name="lock" size={12} /> Bloqueada
          </Badge>
        )}
        {task.stage === 'aprobado' ? (
          <Badge className={task.output_status === 'listo' ? 'bg-emerald-600 text-white' : STAGE_STYLE.aprobado.badge}>
            {task.requires_review ? outputLabel(task.type, task.output_status) : stageLabel(task)}
          </Badge>
        ) : (
          task.priority !== 'media' && <Badge className={PRIORITY_STYLE[task.priority]}>{task.priority === 'alta' ? 'Urgente' : 'Baja'}</Badge>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={`flex items-center gap-1 ${dueTone(task)}`}>
          {task.due_date && (
            <>
              <Icon name="calendar" size={13} /> {shortDate(task.due_date)}
            </>
          )}
          {pieces.length > 0 && (
            <span className="ml-2 flex items-center gap-1 text-cyan-700" title={`${pieces.length} pieza${pieces.length > 1 ? 's' : ''} subida${pieces.length > 1 ? 's' : ''}`}>
              <Icon name={hasVideo ? 'play' : 'image'} size={13} /> {pieces.length}
            </span>
          )}
          {comments > 0 && (
            <span className="ml-2 flex items-center gap-1 text-slate-400">
              <Icon name="message" size={13} /> {comments}
            </span>
          )}
        </span>
        <span className="flex -space-x-1.5">
          <Avatar member={member(task.assignee_id)} size={24} ring />
          {task.stage === 'revision' && task.reviewer_id && <Avatar member={member(task.reviewer_id)} size={24} ring />}
        </span>
      </div>
      {footer && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5" onClick={(e) => e.stopPropagation()}>
          {footer}
        </div>
      )}
    </article>
  )
}

/** Fila compacta para listas (Inicio, Mi trabajo, ficha de cliente). */
export function TaskRow({ task }: { task: Task }) {
  const { openTask, member, clientName } = useApp()
  return (
    <button onClick={() => openTask(task.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-slate-50">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${task.blocked ? 'bg-rose-500' : STAGE_STYLE[task.stage].dot}`} />
      <span className={`hidden h-8 w-1 shrink-0 rounded-full sm:block ${clientTone(clientName(task.client_id)).dot}`} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900">{task.title}</span>
        <span className="block truncate text-xs text-slate-500">
          {clientName(task.client_id) || 'MediaDesign'} · {TYPE_LABEL[task.type]}
        </span>
      </span>
      {task.blocked ? (
        <Badge className="bg-rose-100 text-rose-700">Bloqueada</Badge>
      ) : (
        <Badge className={STAGE_STYLE[task.stage].badge}>{stageLabel(task)}</Badge>
      )}
      <span className={`hidden w-16 text-right text-xs sm:block ${dueTone(task)}`}>{shortDate(task.due_date)}</span>
      <Avatar member={member(task.assignee_id)} size={26} />
    </button>
  )
}
