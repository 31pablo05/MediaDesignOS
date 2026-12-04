import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '../../data/api'
import { buildAiContext } from '../../lib/aiContext'
import { today } from '../../lib/dates'
import { errorText, useApp } from '../../state/store'
import { Button, Card, Drawer, Icon } from '../ui'

/** Abre el asistente desde cualquier parte, opcionalmente con un texto ya escrito. */
export function openAssistant(prefill?: string) {
  window.dispatchEvent(new CustomEvent('mdos-assistant', { detail: prefill ?? '' }))
}

function useAiContext() {
  const { db, me, members, clientName } = useApp()
  return useMemo(() => buildAiContext(db, me, members, clientName), [db, me, members, clientName])
}

// ---------------------------------------------------------------------
// Texto con formato simple: viñetas, **negrita** y _cursiva_
// ---------------------------------------------------------------------

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <b key={i} className="font-semibold">
        {part.slice(2, -2)}
      </b>
    ) : part.startsWith('_') && part.endsWith('_') && part.length > 2 ? (
      <i key={i} className="text-slate-500">
        {part.slice(1, -1)}
      </i>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (!list.length) return
    blocks.push(
      <ul key={`ul${blocks.length}`} className="my-1 space-y-1.5">
        {list.map((li, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-500" />
            <span>{inline(li)}</span>
          </li>
        ))}
      </ul>,
    )
    list = []
  }
  text.split('\n').forEach((raw) => {
    const line = raw.trim()
    const bullet = line.match(/^([-*•]|\d+[.)])\s+(.*)$/)
    if (bullet) return list.push(bullet[2])
    flush()
    if (!line) return
    const heading = line.match(/^#{1,4}\s+(.*)$/)
    blocks.push(
      heading ? (
        <p key={`h${blocks.length}`} className="mt-2 font-semibold text-slate-900">
          {inline(heading[1])}
        </p>
      ) : (
        <p key={`p${blocks.length}`} className="my-1">
          {inline(line)}
        </p>
      ),
    )
  })
  flush()
  return <div className="text-sm leading-relaxed">{blocks}</div>
}

// ---------------------------------------------------------------------
// Resumen del día (Inicio)
// ---------------------------------------------------------------------

export function BriefingCard() {
  const { userId, workspaceId } = useApp()
  const context = useAiContext()
  const [text, setText] = useState<string | null>(null)
  const [state, setState] = useState<'cargando' | 'listo' | 'error'>('cargando')
  const [error, setError] = useState('')
  const day = today()
  const started = useRef(false)

  const generate = async () => {
    setState('cargando')
    try {
      const t = await api.askAssistant({ mode: 'resumen', workspace_id: workspaceId, context, day })
      setText(t)
      setState('listo')
    } catch (e) {
      setError(errorText(e))
      setState('error')
    }
  }

  // Una vez por día: si ya está guardado se muestra, si no se arma solo
  useEffect(() => {
    if (started.current) return
    started.current = true
    api.loadBriefing(userId, day).then((saved) => {
      if (saved) {
        setText(saved)
        setState('listo')
      } else generate()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Card className="border-cyan-200/70 bg-gradient-to-br from-cyan-50/70 to-white p-4 sm:p-5">
      <div className="mb-2 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500 text-white">
          <Icon name="sparkles" size={17} />
        </span>
        <h2 className="flex-1 font-semibold text-slate-900">Para hoy</h2>
        <button
          onClick={generate}
          disabled={state === 'cargando'}
          className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-white hover:text-slate-800 disabled:opacity-50"
          title="Volver a armar el resumen con los datos de ahora"
        >
          Actualizar
        </button>
        <button onClick={() => openAssistant()} className="rounded-lg px-2 py-1 text-xs font-semibold text-cyan-700 hover:bg-white">
          Preguntar →
        </button>
      </div>
      {state === 'cargando' && !text && (
        <div className="space-y-2 py-1">
          {[85, 70, 92].map((w) => (
            <div key={w} className="h-3 animate-pulse rounded bg-cyan-100" style={{ width: `${w}%` }} />
          ))}
        </div>
      )}
      {text && <div className={state === 'cargando' ? 'opacity-50' : ''}><RichText text={text} /></div>}
      {state === 'error' && <p className="text-sm text-rose-600">No se pudo armar el resumen: {error}</p>}
    </Card>
  )
}

// ---------------------------------------------------------------------
// Panel de chat con el asistente
// ---------------------------------------------------------------------

const SUGGESTIONS = [
  '¿Qué tengo que preparar esta semana?',
  '¿Qué está trabado o atrasado?',
  '¿Qué está esperando revisión?',
  'Ordename las prioridades de hoy',
  '¿Qué cobros tenemos pendientes?',
]

type Msg = { role: 'user' | 'assistant'; content: string }

export function AssistantHost() {
  const { workspaceId, toast } = useApp()
  const context = useAiContext()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true)
      const prefill = (e as CustomEvent<string>).detail
      if (prefill) setInput(prefill)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
    window.addEventListener('mdos-assistant', onOpen)
    return () => window.removeEventListener('mdos-assistant', onOpen)
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages, busy])

  const send = async (text: string) => {
    const q = text.trim()
    if (!q || busy) return
    const next: Msg[] = [...messages, { role: 'user', content: q }]
    setMessages(next)
    setInput('')
    setBusy(true)
    try {
      const answer = await api.askAssistant({ mode: 'chat', workspace_id: workspaceId, context, messages: next })
      setMessages([...next, { role: 'assistant', content: answer || 'No tengo respuesta para eso.' }])
    } catch (e) {
      toast(`Asistente: ${errorText(e)}`, 'error')
      setMessages(messages)
      setInput(q)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer open={open} onClose={() => setOpen(false)}>
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500 text-white">
          <Icon name="sparkles" size={19} />
        </span>
        <div className="flex-1">
          <h2 className="font-semibold text-slate-900">Asistente</h2>
          <p className="text-xs text-slate-500">Conoce las tareas, la agenda, los cobros y las ventas del estudio</p>
        </div>
        {messages.length > 0 && (
          <button onClick={() => setMessages([])} className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100" title="Empezar una conversación nueva">
            Nueva
          </button>
        )}
        <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
          <Icon name="x" size={20} />
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.length === 0 && (
          <div>
            <p className="mb-3 text-sm text-slate-600">Preguntale lo que necesites sobre el trabajo, o pedile que te arme un copy, una lista de pasos o un mensaje para un cliente.</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-left text-xs text-slate-700 hover:border-cyan-300 hover:bg-cyan-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-[#18375d] px-3.5 py-2 text-sm text-white">
              {m.content}
            </div>
          ) : (
            <div key={i} className="max-w-[92%] rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-slate-800">
              <RichText text={m.content} />
              <button
                onClick={() => navigator.clipboard?.writeText(m.content).then(() => toast('Copiado'))}
                className="mt-2 text-[11px] font-medium text-slate-400 hover:text-slate-700"
              >
                Copiar
              </button>
            </div>
          ),
        )}
        {busy && (
          <div className="flex w-16 items-center justify-center gap-1 rounded-2xl rounded-tl-sm border border-slate-200 bg-white py-3">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-500" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-slate-200 bg-white p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(input)
              }
            }}
            placeholder="Preguntá algo… (Enter envía)"
            className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-cyan-400"
          />
          <Button onClick={() => send(input)} disabled={!input.trim() || busy} aria-label="Enviar" className="h-11">
            <Icon name="send" size={16} />
          </Button>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">Usa Claude (Haiku). Puede equivocarse: chequeá fechas y montos importantes.</p>
      </div>
    </Drawer>
  )
}

/** Botón de la barra superior */
export function AssistantButton() {
  return (
    <button onClick={() => openAssistant()} className="flex items-center gap-1.5 rounded-xl p-2 text-cyan-700 transition hover:bg-cyan-50 sm:px-3 sm:py-2.5" aria-label="Asistente" title="Asistente">
      <Icon name="sparkles" size={19} />
      <span className="hidden text-sm font-medium xl:inline">Asistente</span>
    </button>
  )
}
