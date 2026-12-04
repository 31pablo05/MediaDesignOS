import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, Button, Card, EmptyState, Icon, PageHeader } from '../components/ui'
import { relativeTime, shortDate, timeOf, localDay } from '../lib/dates'
import type { Message } from '../lib/types'
import { useApp } from '../state/store'
import { AlertsBanner } from '../components/AlertsSetup'

/** Canal del equipo: mensajes de trabajo, con tarea vinculada y mensajes fijados. */
export default function Canal() {
  const { db, markChatSeen } = useApp()
  const messages = useMemo(() => [...db.messages].sort((a, b) => a.created_at.localeCompare(b.created_at)), [db.messages])
  const pinned = messages.filter((m) => m.pinned)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    markChatSeen()
    endRef.current?.scrollIntoView({ block: 'end' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length])

  let lastDay = ''
  return (
    <div className="flex h-[calc(100dvh-8.5rem)] flex-col">
      <PageHeader title="Canal del equipo" icon="message" subtitle="Lo de trabajo, acá. Vinculá la tarea y fijá lo importante; WhatsApp queda para lo demás." />

      <AlertsBanner />

      {pinned.length > 0 && (
        <Card className="mb-3 border-amber-200 bg-amber-50/70 px-4 py-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">📌 Fijados</p>
          <ul className="space-y-1">
            {pinned.map((m) => (
              <li key={m.id} className="text-sm text-amber-950">
                {m.body}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
          {messages.length === 0 && <EmptyState icon="message" title="Todavía no hay mensajes" text="Escribí el primero: un aviso, una duda sobre una tarea, algo para no olvidar." />}
          {messages.map((m) => {
            const day = localDay(m.created_at)
            const header = day !== lastDay ? day : null
            lastDay = day
            return (
              <div key={m.id}>
                {header && (
                  <p className="my-3 text-center text-xs font-medium text-slate-400">
                    <span className="rounded-full bg-slate-100 px-3 py-1">{shortDate(header)}</span>
                  </p>
                )}
                <MessageRow m={m} />
              </div>
            )
          })}
          <div ref={endRef} />
        </div>
        <Composer />
      </Card>
    </div>
  )
}

function MessageRow({ m }: { m: Message }) {
  const { member, userId, actions, db, openTask } = useApp()
  const task = db.tasks.find((t) => t.id === m.task_id)
  const mine = m.author_id === userId
  return (
    <div className={`group flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
      <Avatar member={member(m.author_id)} size={30} />
      <div className={`max-w-[85%] sm:max-w-[70%] ${mine ? 'items-end text-right' : ''} flex flex-col`}>
        <p className="mb-0.5 text-xs text-slate-400">
          <b className="text-slate-600">{member(m.author_id)?.name}</b> · {timeOf(m.created_at)}
          {m.pinned && ' · 📌'}
        </p>
        <div className={`whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-left text-sm ${mine ? 'rounded-tr-sm bg-[#18375d] text-white' : 'rounded-tl-sm bg-slate-100 text-slate-800'}`}>
          {m.body}
          {task && (
            <button onClick={() => openTask(task.id)} className={`mt-1.5 flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium ${mine ? 'theme-fixed bg-white/15 text-cyan-200 hover:bg-white/25' : 'bg-white text-[#18375d] hover:bg-cyan-50'}`}>
              <Icon name="check" size={13} /> {task.title}
            </button>
          )}
        </div>
        <div className={`mt-0.5 flex gap-2 text-[11px] text-slate-400 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ${mine ? 'justify-end' : ''}`}>
          <button onClick={() => actions.togglePin(m)} className="hover:text-amber-600">
            {m.pinned ? 'Desfijar' : 'Fijar'}
          </button>
          {mine && (
            <button onClick={() => confirm('¿Borrar este mensaje?') && actions.deleteMessage(m.id)} className="hover:text-rose-600">
              Borrar
            </button>
          )}
          <span>{relativeTime(m.created_at)}</span>
        </div>
      </div>
    </div>
  )
}

function Composer() {
  const { db, actions, clientName } = useApp()
  const [body, setBody] = useState('')
  const [taskId, setTaskId] = useState('')
  const [sending, setSending] = useState(false)
  const openTasks = db.tasks.filter((t) => t.stage !== 'aprobado').sort((a, b) => a.title.localeCompare(b.title))

  const send = async () => {
    const text = body.trim()
    if (!text || sending) return
    setSending(true)
    try {
      await actions.sendMessage(text, taskId || null)
      setBody('')
      setTaskId('')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="border-t border-slate-100 bg-slate-50/70 p-3">
      <div className="flex gap-2">
        <textarea
          rows={1}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder="Escribí un mensaje… (Enter envía, Shift + Enter salto de línea)"
          className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-cyan-400"
        />
        <Button onClick={send} disabled={!body.trim() || sending} aria-label="Enviar">
          <Icon name="send" size={16} />
        </Button>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Icon name="link" size={14} className="text-slate-400" />
        <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 outline-none sm:max-w-sm">
          <option value="">Vincular a una tarea (opcional)</option>
          {openTasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title} — {clientName(t.client_id) || 'MediaDesign'}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
