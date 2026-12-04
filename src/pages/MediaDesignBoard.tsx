import { useState } from 'react'
import KanbanBoard from '../components/kanban/KanbanBoard'
import { Button, Icon, PageHeader, Select } from '../components/ui'
import type { Area } from '../lib/types'
import { useApp } from '../state/store'

type Scope = 'todo' | 'clientes' | 'interno'

const SCOPES: { v: Scope; label: string }[] = [
  { v: 'todo', label: 'Todo' },
  { v: 'clientes', label: 'Clientes' },
  { v: 'interno', label: 'MediaDesign (interno)' },
]

const AREAS: { v: Area | 'todo'; label: string }[] = [
  { v: 'todo', label: 'Todo lo interno' },
  { v: 'internal', label: 'Marca propia' },
  { v: 'sales', label: 'Ventas' },
  { v: 'administration', label: 'Administración' },
]

/**
 * Pizarra de etapas: todas las tareas (de clientes y del estudio) según en qué etapa están.
 * Avanzan solas con los botones del flujo: Empezar → Enviar a revisión → Aprobar.
 */
export default function MediaDesignBoard() {
  const { db, newTask } = useApp()
  const [scope, setScope] = useState<Scope>('todo')
  const [client, setClient] = useState('')
  const [area, setArea] = useState<Area | 'todo'>('todo')

  const tasks = db.tasks.filter((t) => {
    if (scope === 'clientes') return t.area === 'client_work' && (!client || t.client_id === client)
    if (scope === 'interno') return t.area !== 'client_work' && (area === 'todo' || t.area === area)
    return !client || t.client_id === client
  })
  const internal = scope === 'interno'
  const defaults = internal ? { area: area === 'todo' ? ('internal' as Area) : area, client_id: null } : client ? { client_id: client, area: 'client_work' as Area } : undefined

  return (
    <div>
      <PageHeader
        title="Etapas"
        icon="columns"
        subtitle="Cada tarea, de clientes y del estudio, según en qué etapa está. Avanzan solas con el botón de cada tarjeta: Empezar → Enviar a revisión → Aprobar."
        actions={
          <Button onClick={() => newTask(defaults)}>
            <Icon name="plus" size={16} /> {internal ? 'Nueva tarea interna' : 'Nueva tarea'}
          </Button>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {SCOPES.map((s) => (
          <button
            key={s.v}
            onClick={() => {
              setScope(s.v)
              if (s.v === 'interno') setClient('')
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${scope === s.v ? 'bg-[#18375d] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
          >
            {s.label}
          </button>
        ))}
        {internal ? (
          <Select value={area} onChange={(e) => setArea(e.target.value as Area | 'todo')} className="sm:w-52">
            {AREAS.map((a) => (
              <option key={a.v} value={a.v}>
                {a.label}
              </option>
            ))}
          </Select>
        ) : (
          <Select value={client} onChange={(e) => setClient(e.target.value)} className="sm:w-60">
            <option value="">{scope === 'clientes' ? 'Todos los clientes' : 'Clientes y MediaDesign'}</option>
            {db.clients
              .filter((c) => c.status !== 'finalizado')
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </Select>
        )}
      </div>
      <KanbanBoard tasks={tasks} newDefaults={defaults} />
    </div>
  )
}
