import { useEffect, useState } from 'react'
import { AREA_LABEL, TYPE_LABEL } from '../../lib/labels'
import type { Area, Priority, Task, TaskType } from '../../lib/types'
import { useApp } from '../../state/store'
import { Button, Field, Input, Modal, Select, Textarea } from '../ui'

/** Modal para crear una tarea. Se abre con newTask(defaults) desde cualquier pantalla. */
export default function TaskForm() {
  const { taskDraft, closeTaskForm, db, members, actions, openTask } = useApp()
  const [f, setF] = useState<Partial<Task>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (taskDraft) {
      setF({
        title: '',
        type: 'otro',
        area: taskDraft.client_id ? 'client_work' : taskDraft.area ?? 'client_work',
        priority: 'media',
        requires_review: true,
        assignee_id: null,
        ...taskDraft,
      })
    }
  }, [taskDraft])

  if (!taskDraft) return null
  const set = <K extends keyof Task>(k: K, v: Task[K]) => setF((s) => ({ ...s, [k]: v }))
  const projects = db.projects.filter((p) => p.client_id === f.client_id && p.status !== 'finalizado')
  const deal = db.deals.find((d) => d.id === f.deal_id)

  const save = async (openAfter: boolean) => {
    if (!f.title?.trim()) return
    setSaving(true)
    try {
      let area = (f.area ?? 'client_work') as Area
      if (area === 'client_work' && !f.client_id) area = 'internal'
      const task = await actions.createTask({ ...f, title: f.title.trim(), area, reviewer_id: f.reviewer_id || null })
      closeTaskForm()
      if (openAfter) openTask(task.id)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={closeTaskForm}
      title="Nueva tarea"
      wide
      footer={
        <>
          <Button variant="ghost" onClick={closeTaskForm}>
            Cancelar
          </Button>
          <Button variant="secondary" disabled={saving || !f.title?.trim()} onClick={() => save(true)}>
            Crear y abrir
          </Button>
          <Button disabled={saving || !f.title?.trim()} onClick={() => save(false)}>
            Crear tarea
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          save(false)
        }}
      >
        <div className="sm:col-span-2">
          <Field label="Título *">
            <Input autoFocus value={f.title ?? ''} onChange={(e) => set('title', e.target.value)} placeholder="Ej: Reel Día del Corazón" />
          </Field>
        </div>
        {deal && (
          <p className="rounded-lg bg-fuchsia-50 px-3 py-2 text-sm text-fuchsia-800 sm:col-span-2">
            Vinculada a la oportunidad <b>{deal.name}</b>
          </p>
        )}
        <Field label="Cliente">
          <Select
            value={f.client_id ?? ''}
            onChange={(e) => {
              const v = e.target.value || null
              setF((s) => ({ ...s, client_id: v, project_id: null, area: v ? 'client_work' : s.area === 'client_work' ? 'internal' : s.area }))
            }}
          >
            <option value="">— Sin cliente (MediaDesign) —</option>
            {db.clients
              .filter((c) => c.status !== 'finalizado')
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Proyecto (opcional)">
          <Select value={f.project_id ?? ''} onChange={(e) => set('project_id', e.target.value || null)} disabled={!f.client_id}>
            <option value="">— Sin proyecto —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tipo">
          <Select
            value={f.type}
            onChange={(e) => {
              const type = e.target.value as TaskType
              setF((s) => ({ ...s, type, requires_review: type === 'administracion' ? false : s.requires_review }))
            }}
          >
            {Object.entries(TYPE_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Área" hint="Define en qué pizarra aparece">
          <Select value={f.area} onChange={(e) => set('area', e.target.value as Area)}>
            {Object.entries(AREA_LABEL).map(([v, l]) => (
              <option key={v} value={v} disabled={v === 'client_work' && !f.client_id}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Responsable" hint="Libre = queda en el tablero para que la tome cualquiera">
          <Select value={f.assignee_id ?? ''} onChange={(e) => set('assignee_id', e.target.value || null)}>
            <option value="">Libre — cualquiera la puede tomar</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Revisa" hint="Si lo dejás vacío, revisa el otro integrante">
          <Select value={f.reviewer_id ?? ''} onChange={(e) => set('reviewer_id', e.target.value || null)} disabled={!f.requires_review}>
            <option value="">Automático</option>
            {members
              .filter((m) => m.id !== f.assignee_id)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Prioridad">
          <Select value={f.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </Select>
        </Field>
        <Field label="Fecha límite">
          <Input type="date" value={f.due_date ?? ''} onChange={(e) => set('due_date', e.target.value || null)} />
        </Field>
        <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" className="h-4 w-4 accent-[#18375d]" checked={!!f.requires_review} onChange={(e) => set('requires_review', e.target.checked)} />
          Requiere revisión del otro antes de aprobarse
          <span className="text-xs text-slate-400">(destildalo para tareas administrativas)</span>
        </label>
        <div className="sm:col-span-2">
          <Field label="Descripción">
            <Textarea value={f.description ?? ''} onChange={(e) => set('description', e.target.value)} placeholder="Detalles, brief, qué pidió el cliente…" />
          </Field>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  )
}
