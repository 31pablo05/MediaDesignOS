import { useState } from 'react'
import KanbanBoard from '../components/kanban/KanbanBoard'
import { Button, Icon, PageHeader } from '../components/ui'
import type { Area } from '../lib/types'
import { useApp } from '../state/store'

const FILTERS: { v: Area | 'todo'; label: string }[] = [
  { v: 'todo', label: 'Todo lo interno' },
  { v: 'internal', label: 'MediaDesign' },
  { v: 'sales', label: 'Ventas' },
  { v: 'administration', label: 'Administración' },
]

/** Pizarra del trabajo propio del estudio: marketing, propuestas, facturación, organización. */
export default function MediaDesignBoard() {
  const { db, newTask } = useApp()
  const [area, setArea] = useState<Area | 'todo'>('todo')
  const tasks = db.tasks.filter((t) => t.area !== 'client_work' && (area === 'todo' || t.area === area))

  return (
    <div>
      <PageHeader
        title="MediaDesign"
        icon="diamond"
        subtitle="Operación interna del estudio: marca propia, propuestas, facturación y organización."
        actions={
          <Button onClick={() => newTask({ area: area === 'todo' ? 'internal' : area, client_id: null })}>
            <Icon name="plus" size={16} /> Nueva tarea interna
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.v}
            onClick={() => setArea(f.v)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${area === f.v ? 'bg-[#18375d] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <KanbanBoard tasks={tasks} newDefaults={{ area: area === 'todo' ? 'internal' : area, client_id: null }} />
    </div>
  )
}
