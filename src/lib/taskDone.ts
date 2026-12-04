import type { Task, TaskReview } from './types'

/** Cuándo se terminó una tarea: su última aprobación, o la última modificación si se completó sin revisión. */
export function taskDoneAt(reviews: TaskReview[], t: Task): string {
  return (
    reviews
      .filter((r) => r.task_id === t.id && r.decision === 'aprobado')
      .map((r) => r.created_at)
      .sort()
      .pop() ?? t.updated_at ?? t.created_at
  )
}
