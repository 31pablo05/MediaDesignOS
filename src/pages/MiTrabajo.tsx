import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TaskRow } from '../components/tasks/TaskCard'
import { Button, Card, EmptyState, Icon, PageHeader, Tabs } from '../components/ui'
import { addDays, daysFromToday, today } from '../lib/dates'
import { useApp } from '../state/store'

type Tab = 'hoy' | 'proximas' | 'en_trabajo' | 'revision' | 'bloqueadas' | 'vencidas' | 'todas' | 'libres'

export default function MiTrabajo() {
  const { db, userId, newTask } = useApp()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'hoy')
  const t = today()
  const mine = db.tasks.filter((x) => x.assignee_id === userId && x.stage !== 'aprobado')

  const lists: Record<Tab, typeof mine> = {
    hoy: mine.filter((x) => x.due_date === t),
    proximas: mine.filter((x) => x.due_date && x.due_date > t && x.due_date <= addDays(t, 7)),
    en_trabajo: mine.filter((x) => x.stage === 'en_trabajo'),
    revision: db.tasks.filter((x) => x.stage === 'revision' && x.reviewer_id === userId),
    bloqueadas: mine.filter((x) => x.blocked),
    vencidas: mine.filter((x) => x.due_date && daysFromToday(x.due_date) < 0),
    todas: mine,
    libres: db.tasks.filter((x) => !x.assignee_id && x.stage !== 'aprobado'),
  }
  const items = [...lists[tab]].sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
  const tabs: { value: Tab; label: string; count: number }[] = [
    { value: 'hoy', label: 'Hoy', count: lists.hoy.length },
    { value: 'todas', label: 'Todas las mías', count: lists.todas.length },
    { value: 'proximas', label: 'Próximos 7 días', count: lists.proximas.length },
    { value: 'en_trabajo', label: 'En trabajo', count: lists.en_trabajo.length },
    { value: 'revision', label: 'Esperando mi revisión', count: lists.revision.length },
    { value: 'bloqueadas', label: 'Bloqueadas', count: lists.bloqueadas.length },
    { value: 'vencidas', label: 'Vencidas', count: lists.vencidas.length },
    { value: 'libres', label: 'Libres para tomar', count: lists.libres.length },
  ]

  return (
    <div>
      <PageHeader
        title="Mi trabajo"
        icon="check"
        subtitle="Solo lo que te toca a vos. Sin recorrer todas las pizarras."
        actions={
          <Button onClick={() => newTask({ assignee_id: userId })} title="Se crea asignada a vos">
            <Icon name="plus" size={16} /> Nueva tarea
          </Button>
        }
      />
      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} items={tabs} />
      </div>
      <Card>
        {items.length === 0 ? (
          <EmptyState icon="check" title="Nada por acá" text={tab === 'libres' ? 'No hay tareas libres en el tablero.' : 'No tenés tareas en esta sección.'} />
        ) : (
          <div className="divide-y divide-slate-100">{items.map((x) => <TaskRow key={x.id} task={x} />)}</div>
        )}
      </Card>
    </div>
  )
}
