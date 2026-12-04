import { useRef, useState } from 'react'
import { Avatar, Button, Card, EmptyState, Field, Icon, Input, Modal, PageHeader, Tabs, Textarea } from '../components/ui'
import { IDEA_COLORS } from '../lib/labels'
import { createOpener } from '../lib/opener'
import type { Idea } from '../lib/types'
import { useApp } from '../state/store'

const opener = createOpener<true>()
export const openIdeaForm = () => opener.open(true)

const W = 1600
const H = 1000
const tilt = (id: string) => ((id.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 9) - 4) * 0.8

export default function Ideas() {
  const { db } = useApp()
  const [formOpen, closeForm] = opener.useHost()
  const [view, setView] = useState<'tablero' | 'lista'>(() => (window.innerWidth < 768 ? 'lista' : 'tablero'))
  const [converting, setConverting] = useState<Idea | null>(null)
  const ideas = db.ideas.filter((i) => !i.converted_task_id)

  return (
    <div>
      <PageHeader
        title="Aula de Ideas"
        icon="bulb"
        subtitle="Un espacio libre para pegar ideas sueltas. Sin fechas, sin responsables. Cuando una sirve, se convierte en tarea."
        actions={
          <>
            <Tabs value={view} onChange={setView} items={[{ value: 'tablero', label: 'Tablero' }, { value: 'lista', label: 'Lista' }]} />
            <Button onClick={openIdeaForm}>
              <Icon name="plus" size={16} /> Nueva idea
            </Button>
          </>
        }
      />

      {ideas.length === 0 ? (
        <Card>
          <EmptyState icon="bulb" title="Todavía no hay ideas" text="Pegá la primera: un reel, una campaña, algo para la marca…" action={<Button onClick={openIdeaForm}>Nueva idea</Button>} />
        </Card>
      ) : view === 'tablero' ? (
        <Board ideas={ideas} onConvert={setConverting} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ideas.map((i) => (
            <Sticker key={i.id} idea={i} onConvert={() => setConverting(i)} />
          ))}
        </div>
      )}

      {formOpen && <IdeaForm onClose={closeForm} />}
      {converting && <ConvertModal idea={converting} onClose={() => setConverting(null)} />}
    </div>
  )
}

function Board({ ideas, onConvert }: { ideas: Idea[]; onConvert: (i: Idea) => void }) {
  const { actions } = useApp()
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; x: number; y: number } | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)

  const onPointerDown = (e: React.PointerEvent, idea: Idea) => {
    if ((e.target as HTMLElement).closest('button')) return
    const rect = boardRef.current!.getBoundingClientRect()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDrag({ id: idea.id, dx: e.clientX - rect.left - idea.position_x, dy: e.clientY - rect.top - idea.position_y, x: idea.position_x, y: idea.position_y })
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return
    const rect = boardRef.current!.getBoundingClientRect()
    const x = Math.max(0, Math.min(W - 220, e.clientX - rect.left - drag.dx))
    const y = Math.max(0, Math.min(H - 160, e.clientY - rect.top - drag.dy))
    setDrag({ ...drag, x, y })
  }
  const onPointerUp = () => {
    if (!drag) return
    actions.updateIdea(drag.id, { position_x: Math.round(drag.x), position_y: Math.round(drag.y) })
    setDrag(null)
  }

  return (
    <div className="overflow-auto rounded-2xl border border-slate-200 bg-white">
      <div
        ref={boardRef}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className="relative"
        style={{ width: W, height: H, backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '22px 22px' }}
      >
        {ideas.map((i) => {
          const pos = drag?.id === i.id ? { x: drag.x, y: drag.y } : { x: i.position_x, y: i.position_y }
          return (
            <div
              key={i.id}
              onPointerDown={(e) => onPointerDown(e, i)}
              className={`absolute w-52 touch-none select-none ${drag?.id === i.id ? 'z-10 cursor-grabbing' : 'cursor-grab'}`}
              style={{ left: pos.x, top: pos.y, transform: `rotate(${drag?.id === i.id ? 0 : tilt(i.id)}deg)` }}
            >
              <Sticker idea={i} onConvert={() => onConvert(i)} lifted={drag?.id === i.id} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Sticker({ idea, onConvert, lifted }: { idea: Idea; onConvert: () => void; lifted?: boolean }) {
  const { member, actions } = useApp()
  return (
    <div className={`theme-fixed group rounded-lg p-4 shadow-[0_6px_16px_-6px_rgba(15,23,42,0.35)] transition-shadow ${lifted ? 'shadow-2xl' : ''}`} style={{ background: idea.color }}>
      <p className="whitespace-pre-wrap text-[15px] font-semibold leading-snug text-slate-900">{idea.title}</p>
      {idea.content && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{idea.content}</p>}
      <div className="mt-3 flex items-center justify-between">
        <Avatar member={member(idea.created_by)} size={22} />
        <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
          <button onClick={onConvert} className="rounded-md bg-white/70 px-2 py-1 text-[11px] font-semibold text-[#18375d] hover:bg-white" title="Convertir en tarea">
            → Tarea
          </button>
          <button onClick={() => confirm('¿Borrar esta idea?') && actions.deleteIdea(idea.id)} className="rounded-md bg-white/70 p-1 text-slate-500 hover:bg-white hover:text-rose-600" title="Borrar">
            <Icon name="trash" size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}

function IdeaForm({ onClose }: { onClose: () => void }) {
  const { actions } = useApp()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [color, setColor] = useState(IDEA_COLORS[0])
  const save = async () => {
    await actions.createIdea({
      title: title.trim(),
      content: content.trim() || null,
      color,
      position_x: 40 + Math.round(Math.random() * 700),
      position_y: 40 + Math.round(Math.random() * 400),
    })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Nueva idea"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!title.trim()} onClick={save}>
            Pegar en el tablero
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="La idea *">
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Reel mostrando el detrás de escena" />
        </Field>
        <Field label="Detalle (opcional)">
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} />
        </Field>
        <div>
          <p className="mb-2 text-xs font-medium text-slate-600">Color</p>
          <div className="flex gap-2">
            {IDEA_COLORS.map((c) => (
              <button key={c} onClick={() => setColor(c)} className={`h-9 w-9 rounded-lg ring-offset-2 ${color === c ? 'ring-2 ring-[#18375d]' : ''}`} style={{ background: c }} aria-label={`Color ${c}`} />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}

function ConvertModal({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const { actions, db, members, userId, openTask } = useApp()
  const [title, setTitle] = useState(idea.title)
  const [client, setClient] = useState('')
  const [assignee, setAssignee] = useState(userId)
  const [due, setDue] = useState('')
  return (
    <Modal
      open
      onClose={onClose}
      title="Convertir en tarea"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!title.trim()}
            onClick={async () => {
              const task = await actions.convertIdea(idea, {
                title: title.trim(),
                description: idea.content ?? null,
                client_id: client || null,
                area: client ? 'client_work' : 'internal',
                assignee_id: assignee || null,
                due_date: due || null,
              })
              onClose()
              openTask(task.id)
            }}
          >
            Crear tarea
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Título">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </div>
        <Field label="Cliente (vacío = MediaDesign)">
          <select value={client} onChange={(e) => setClient(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <option value="">— MediaDesign —</option>
            {db.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Responsable">
          <select value={assignee ?? ''} onChange={(e) => setAssignee(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Fecha límite">
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
