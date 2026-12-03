import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { stageLabel } from '../../lib/labels'
import { useApp } from '../../state/store'
import { Icon } from '../ui'

interface Result {
  group: string
  label: string
  sub?: string
  icon: string
  run: () => void
}

const PAGES = [
  { label: 'Ir a Inicio', to: '/', icon: 'home' },
  { label: 'Ir a Mi trabajo', to: '/mi-trabajo', icon: 'check' },
  { label: 'Ir al Tablero del equipo', to: '/equipo', icon: 'users' },
  { label: 'Ir al Canal', to: '/canal', icon: 'message' },
  { label: 'Ir a Vista global', to: '/vista-global', icon: 'grid' },
  { label: 'Ir a MediaDesign', to: '/mediadesign', icon: 'diamond' },
  { label: 'Ir a Ideas', to: '/ideas', icon: 'bulb' },
  { label: 'Ir a Calendario', to: '/calendario', icon: 'calendar' },
  { label: 'Ir a Clientes', to: '/clientes', icon: 'users' },
  { label: 'Ir a Ventas', to: '/ventas', icon: 'deal' },
  { label: 'Ir a Cobros', to: '/cobros', icon: 'money' },
]

export default function CommandPalette() {
  const { paletteOpen, setPaletteOpen, db, openTask, actions, toast, clientName, newTask } = useApp()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (paletteOpen) {
      setQ('')
      setSel(-1)
      setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [paletteOpen])

  const close = () => setPaletteOpen(false)

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase()
    if (!term) {
      return PAGES.map((p) => ({ group: 'Navegar', label: p.label, icon: p.icon, run: () => navigate(p.to) }))
    }
    const has = (s?: string | null) => !!s && s.toLowerCase().includes(term)
    const out: Result[] = []
    db.tasks.filter((t) => has(t.title)).slice(0, 6).forEach((t) =>
      out.push({ group: 'Tareas', label: t.title, sub: `${clientName(t.client_id) || 'MediaDesign'} · ${stageLabel(t)}`, icon: 'check', run: () => openTask(t.id) }),
    )
    db.clients.filter((c) => has(c.name)).slice(0, 5).forEach((c) =>
      out.push({ group: 'Clientes', label: c.name, sub: c.service ?? undefined, icon: 'users', run: () => navigate(`/clientes/${c.id}`) }),
    )
    db.projects.filter((p) => has(p.name)).slice(0, 5).forEach((p) =>
      out.push({ group: 'Proyectos', label: p.name, sub: clientName(p.client_id), icon: 'folder', run: () => navigate(`/clientes/${p.client_id}?tab=proyectos`) }),
    )
    db.ideas.filter((i) => !i.converted_task_id && has(i.title)).slice(0, 5).forEach((i) =>
      out.push({ group: 'Ideas', label: i.title, icon: 'bulb', run: () => navigate('/ideas') }),
    )
    db.deals.filter((d) => has(d.name) || has(d.company)).slice(0, 5).forEach((d) =>
      out.push({ group: 'Ventas', label: d.name, sub: d.service ?? undefined, icon: 'deal', run: () => navigate('/ventas') }),
    )
    PAGES.filter((p) => has(p.label)).forEach((p) => out.push({ group: 'Navegar', label: p.label, icon: p.icon, run: () => navigate(p.to) }))
    return out
  }, [q, db, navigate, openTask, clientName])

  if (!paletteOpen) return null

  const quickCapture = async () => {
    const title = q.trim()
    if (!title) return
    close()
    await actions.createTask({ title, area: 'internal', assignee_id: null, requires_review: true })
    toast('Capturada en el Inbox — organizala desde Inicio')
  }

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSel((s) => Math.min(s + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSel((s) => Math.max(s - 1, -1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (sel >= 0 && results[sel]) {
        results[sel].run()
        close()
      } else quickCapture()
    }
  }

  let lastGroup = ''
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={close}>
      <div onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4">
          <Icon name="search" className="text-slate-400" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setSel(-1)
            }}
            onKeyDown={onKey}
            placeholder="Buscá tareas, clientes, ideas… o escribí algo y Enter para capturarlo"
            className="h-14 flex-1 bg-transparent text-[15px] text-slate-800 outline-none placeholder:text-slate-400"
          />
          <kbd className="rounded border border-slate-200 px-1.5 text-[11px] text-slate-400">Esc</kbd>
        </div>
        <div className="max-h-[50vh] overflow-y-auto py-2">
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null
            lastGroup = r.group
            return (
              <div key={`${r.group}-${r.label}-${i}`}>
                {header && <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{header}</p>}
                <button
                  onMouseEnter={() => setSel(i)}
                  onClick={() => {
                    r.run()
                    close()
                  }}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left ${sel === i ? 'bg-cyan-50' : ''}`}
                >
                  <Icon name={r.icon} size={17} className="text-slate-400" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-800">{r.label}</span>
                    {r.sub && <span className="block truncate text-xs text-slate-400">{r.sub}</span>}
                  </span>
                </button>
              </div>
            )
          })}
          {q.trim() && results.length === 0 && <p className="px-4 py-3 text-sm text-slate-500">Sin resultados.</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
          <span>
            <b className="text-slate-700">Enter</b> captura “{q.trim() || '…'}” como tarea en el Inbox · <b className="text-slate-700">↑↓</b> para elegir un resultado
          </span>
          <button
            onClick={() => {
              close()
              newTask({ title: q.trim() || undefined })
            }}
            className="font-medium text-[#18375d] hover:underline"
          >
            Tarea completa →
          </button>
        </div>
      </div>
    </div>
  )
}
