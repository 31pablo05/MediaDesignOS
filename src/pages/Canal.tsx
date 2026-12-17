import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent, type TouchEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { AlertsBanner } from '../components/AlertsSetup'
import { STICKERS, Sticker } from '../components/chat/Stickers'
import { Avatar, Button, Card, EmptyState, Icon, PageHeader } from '../components/ui'
import { api } from '../data/api'
import { localDay, relativeTime, shortDate, timeOf } from '../lib/dates'
import { formatDuration, usePieceUrls } from '../lib/media'
import { messagePreview } from '../lib/messages'
import { setMiniChat } from '../lib/miniChat'
import type { Message, MessageReply } from '../lib/types'
import { errorText, useApp } from '../state/store'
import { buzzScreen } from '../lib/alerts'

const EMOJIS = ['👍', '👌', '🙌', '👏', '🔥', '💯', '✅', '❌', '⚠️', '⏰', '📌', '📷', '🎬', '🎨', '💡', '🚀', '😂', '😅', '😍', '🥳', '😮', '🤔', '😴', '☕', '❤️', '💪', '🙏', '👀']
const MAX_AUDIO_SECONDS = 180
/** Cuánto hay que deslizar un mensaje (en el celu) para responderlo */
const SWIPE_REPLY = 56

/**
 * Borrador de lo que se está escribiendo. Vive fuera de los componentes para no perderse
 * al pasar entre la pantalla del Canal y la ventanita, o al achicarla.
 */
const draft: { body: string; taskId: string; reply: MessageReply | null } = { body: '', taskId: '', reply: null }

/** Canal del equipo: mensajes, fotos, audios y stickers, con tarea vinculada y mensajes fijados. */
export default function Canal() {
  const navigate = useNavigate()

  /** Pasa el chat a la ventanita flotante y vuelve a la pantalla anterior. */
  const minimize = () => {
    setMiniChat({ open: true, collapsed: false })
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/')
  }

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col sm:h-[calc(100dvh-8.5rem)]">
      {/* en el celu se oculta la bajada para dejarle más lugar al chat */}
      <div className="max-sm:[&_p]:hidden">
        <PageHeader
          title="Canal del equipo"
          icon="message"
          subtitle="Lo de trabajo, acá. Vinculá la tarea y fijá lo importante; WhatsApp queda para lo demás."
          actions={
            <Button variant="secondary" size="sm" onClick={minimize} title="Seguí trabajando con el chat en una ventanita flotante">
              <Icon name="minimize" size={15} /> Minimizar
            </Button>
          }
        />
      </div>

      <AlertsBanner />
      <ChatThread />
    </div>
  )
}

/**
 * La conversación completa (mensajes + caja para escribir).
 * Se usa en la pantalla del Canal y, en versión compacta, en la ventanita flotante.
 */
export function ChatThread({ compact = false }: { compact?: boolean }) {
  const { db, markChatSeen, toast } = useApp()
  const messages = useMemo(() => [...db.messages].sort((a, b) => a.created_at.localeCompare(b.created_at)), [db.messages])
  const pinned = messages.filter((m) => m.pinned)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [viewer, setViewer] = useState<Message | null>(null)
  const [dropped, setDropped] = useState<File[] | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [reply, setReplyState] = useState<MessageReply | null>(draft.reply)
  const setReply = (r: MessageReply | null) => {
    draft.reply = r
    setReplyState(r)
  }
  const [flash, setFlash] = useState<string | null>(null)

  useEffect(() => {
    markChatSeen()
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length])

  // Al abrirse la barrita de "Respondiendo a…" la lista se achica: si estabas abajo de todo, seguís viendo el final
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !reply) return
    requestAnimationFrame(() => {
      if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight
    })
  }, [reply])

  const onDrop = (e: DragEvent) => {
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'))
    if (!files.length) return
    e.preventDefault()
    setDropped(files)
  }

  /** Lleva al mensaje original de una respuesta y lo resalta un momento. */
  const jumpTo = (id: string) => {
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-msg="${id}"]`)
    if (!el) return toast('Ese mensaje ya no está en el chat', 'error')
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setFlash(id)
    setTimeout(() => setFlash((f) => (f === id ? null : f)), 1800)
  }

  const startReply = (m: Message, quote?: string) =>
    setReply({ id: m.id, author_id: m.author_id, preview: (quote?.trim() || messagePreview(m) || '').slice(0, 240), kind: m.kind ?? 'text' })

  let lastDay = ''
  return (
    <>
      {!compact && pinned.length > 0 && (
        <Card className="mb-3 border-amber-200 bg-amber-50/70 px-4 py-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">📌 Fijados</p>
          <ul className="max-h-16 space-y-1 overflow-y-auto sm:max-h-none">
            {pinned.map((m) => (
              <li key={m.id} className="text-sm text-amber-950 max-sm:line-clamp-1">
                <button onClick={() => jumpTo(m.id)} className="text-left hover:underline">
                  {messagePreview(m)}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className={`relative flex min-h-0 flex-1 flex-col overflow-hidden transition ${compact ? 'rounded-none border-0 shadow-none' : ''} ${dragOver ? 'ring-4 ring-cyan-200' : ''}`}>
        <div
          ref={scrollRef}
          className={`flex-1 overflow-y-auto overflow-x-hidden ${compact ? 'space-y-2.5 px-3 py-3' : 'space-y-3 px-4 py-4 sm:px-5'}`}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes('Files')) return
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDragOver(false)}
          onDrop={onDrop}
        >
          {messages.length === 0 && <EmptyState icon="message" title="Todavía no hay mensajes" text="Escribí el primero, mandá una foto, un audio o un sticker." />}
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
                <MessageRow m={m} compact={compact} flash={flash === m.id} onOpen={setViewer} onReply={startReply} onJump={jumpTo} />
              </div>
            )
          })}
        </div>
        <Composer dropped={dropped} onDroppedHandled={() => setDropped(null)} reply={reply} onCancelReply={() => setReply(null)} compact={compact} />
        {dragOver && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-cyan-50/80 text-sm font-semibold text-cyan-800">Soltá la foto para mandarla</div>
        )}
      </Card>

      {viewer && <MediaViewer m={viewer} onClose={() => setViewer(null)} />}
    </>
  )
}

/** Texto seleccionado dentro de un elemento (para responder citando solo una parte). */
function selectionInside(el: HTMLElement | null) {
  const sel = window.getSelection()
  if (!el || !sel || sel.isCollapsed || !sel.anchorNode || !el.contains(sel.anchorNode)) return ''
  return sel.toString()
}

function MessageRow({
  m,
  compact,
  flash,
  onOpen,
  onReply,
  onJump,
}: {
  m: Message
  compact: boolean
  flash: boolean
  onOpen: (m: Message) => void
  onReply: (m: Message, quote?: string) => void
  onJump: (id: string) => void
}) {
  const { member, userId, actions, db, openTask } = useApp()
  const task = db.tasks.find((t) => t.id === m.task_id)
  const mine = m.author_id === userId
  const kind = m.kind ?? 'text'
  const replyTo = m.attachment?.reply_to
  const bodyRef = useRef<HTMLDivElement>(null)
  const quote = useRef('')
  const hadSelection = useRef(false)
  const touch = useRef<{ x: number; y: number; dx: number; horizontal: boolean | null } | null>(null)
  const [dx, setDx] = useState(0)
  const bubble = `rounded-2xl text-left text-sm ${mine ? 'rounded-tr-sm bg-[#18375d] text-white' : 'rounded-tl-sm bg-slate-100 text-slate-800'}`

  const taskChip = task && (
    <button
      onClick={() => openTask(task.id)}
      className={`mt-1.5 flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium ${mine ? 'theme-fixed bg-white/15 text-cyan-200 hover:bg-white/25' : 'bg-white text-[#18375d] hover:bg-cyan-50'}`}
    >
      <Icon name="check" size={13} /> {task.title}
    </button>
  )

  const quoteBlock = replyTo && <ReplyQuote r={replyTo} mine={mine} onJump={onJump} />

  // Deslizar a la derecha (en el celu) para responder, como en WhatsApp
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY, dx: 0, horizontal: null }
  }
  const onTouchMove = (e: TouchEvent) => {
    const s = touch.current
    if (!s) return
    const t = e.touches[0]
    const ddx = t.clientX - s.x
    const ddy = t.clientY - s.y
    if (s.horizontal === null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) s.horizontal = Math.abs(ddx) > Math.abs(ddy) && ddx > 0
    if (!s.horizontal) return
    s.dx = Math.max(0, Math.min(ddx, 80))
    setDx(s.dx)
  }
  const onTouchEnd = () => {
    if (touch.current && touch.current.dx >= SWIPE_REPLY) {
      navigator.vibrate?.(15)
      onReply(m)
    }
    touch.current = null
    setDx(0)
  }

  return (
    <div
      data-msg={m.id}
      className={`group relative flex gap-2.5 rounded-xl transition-colors duration-700 ${mine ? 'flex-row-reverse' : ''} ${flash ? 'bg-cyan-100/70' : ''}`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      onMouseDown={(e) => {
        // se anota si ya había texto elegido ANTES del clic (el doble clic elige una palabra por su cuenta)
        if (e.detail <= 1) hadSelection.current = !!window.getSelection()?.toString().trim()
      }}
      onDoubleClick={(e) => {
        // doble clic en el mensaje = responder (salvo que ya se estuviera eligiendo texto)
        if ((e.target as HTMLElement).closest('button, audio, video, a')) return
        if (hadSelection.current) return
        window.getSelection()?.removeAllRanges()
        onReply(m)
      }}
      style={dx ? { transform: `translateX(${dx}px)` } : { transition: 'transform 0.2s' }}
    >
      {dx > 0 && (
        <span className="absolute -left-9 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-slate-200 text-slate-600" style={{ opacity: Math.min(1, dx / SWIPE_REPLY) }}>
          <Icon name="reply" size={15} />
        </span>
      )}
      <Avatar member={member(m.author_id)} size={compact ? 24 : 30} />
      <div className={`${compact ? 'max-w-[88%]' : 'max-w-[85%] sm:max-w-[70%]'} ${mine ? 'items-end text-right' : ''} flex min-w-0 flex-col`}>
        <p className="mb-0.5 text-xs text-slate-400">
          <b className="text-slate-600">{member(m.author_id)?.name}</b> · {timeOf(m.created_at)}
          {m.pinned && ' · 📌'}
        </p>

        <div ref={bodyRef} className={`flex min-w-0 flex-col ${mine ? 'items-end' : ''}`}>
          {kind === 'sticker' && (
            <div className="py-1">
              {quoteBlock && <div className={`max-w-[220px] rounded-xl p-1 ${mine ? 'theme-fixed bg-[#18375d]' : 'bg-slate-100'}`}>{quoteBlock}</div>}
              <Sticker id={m.attachment?.sticker ?? ''} size={compact ? 96 : 128} />
              {task && <div className="max-w-[200px]">{taskChip}</div>}
            </div>
          )}

          {(kind === 'image' || kind === 'video') && (
            <div className={`${bubble} p-1.5`}>
              {quoteBlock}
              <MediaThumb m={m} onOpen={() => onOpen(m)} />
              {(m.body || task) && (
                <div className="whitespace-pre-wrap break-words px-2 pb-1 pt-1.5">
                  {m.body}
                  {taskChip}
                </div>
              )}
            </div>
          )}

          {kind === 'audio' && (
            <div className={`${bubble} px-3 py-2`}>
              {quoteBlock}
              <VoicePlayer m={m} mine={mine} />
              {taskChip}
            </div>
          )}

          {kind === 'buzz' && (
            <div className={`${Date.now() - new Date(m.created_at).getTime() < 60_000 ? 'mdos-zumbido-bubble' : ''} rounded-2xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2 text-left text-sm text-amber-950 ${mine ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}>
              <p className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-700">
                <Icon name="bell" size={13} /> {mine ? 'Mandaste un zumbido' : `${member(m.author_id)?.name ?? 'Te'} te zumbó`}
              </p>
              <div className="whitespace-pre-wrap break-words font-medium">{m.body}</div>
              {taskChip}
            </div>
          )}

          {kind === 'text' && (
            <div className={`${bubble} whitespace-pre-wrap break-words px-3.5 py-2`}>
              {quoteBlock}
              {m.body}
              {taskChip}
            </div>
          )}
        </div>

        <div className={`mt-0.5 flex gap-2 text-[11px] text-slate-400 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ${mine ? 'justify-end' : ''}`}>
          <button
            // se lee la selección antes de que el clic la borre: si elegiste un pedazo del texto, se cita solo eso
            onPointerDown={() => (quote.current = selectionInside(bodyRef.current))}
            onClick={() => {
              onReply(m, quote.current)
              quote.current = ''
            }}
            className="flex items-center gap-0.5 font-medium hover:text-cyan-700"
            title="Responder (también: doble clic en el mensaje, o deslizarlo en el celu). Si elegís un pedazo del texto, se cita solo eso."
          >
            <Icon name="reply" size={12} /> Responder
          </button>
          <button onClick={() => actions.togglePin(m)} className="hover:text-amber-600">
            {m.pinned ? 'Desfijar' : 'Fijar'}
          </button>
          {mine && (
            <button onClick={() => confirm('¿Borrar este mensaje?') && actions.deleteMessage(m)} className="hover:text-rose-600">
              Borrar
            </button>
          )}
          {!compact && <span>{relativeTime(m.created_at)}</span>}
        </div>
      </div>
    </div>
  )
}

/** La cita del mensaje respondido, dentro de la burbuja. Al tocarla te lleva al original. */
function ReplyQuote({ r, mine, onJump }: { r: MessageReply; mine: boolean; onJump: (id: string) => void }) {
  const { member, userId } = useApp()
  const who = r.author_id === userId ? 'Vos' : (member(r.author_id)?.name ?? 'Alguien')
  return (
    <button
      onClick={() => onJump(r.id)}
      className={`mb-1.5 block w-full min-w-[140px] rounded-lg border-l-4 px-2.5 py-1.5 text-left text-xs transition ${
        mine ? 'theme-fixed border-cyan-300 bg-white/15 text-white/85 hover:bg-white/25' : 'border-[#18375d] bg-white text-slate-600 hover:bg-cyan-50'
      }`}
      title="Ir al mensaje original"
    >
      <b className={`block ${mine ? 'text-cyan-200' : 'text-[#18375d]'}`}>{who}</b>
      <span className="line-clamp-3 whitespace-pre-wrap break-words">{r.preview}</span>
    </button>
  )
}

/** Miniatura de foto o video dentro del mensaje. */
function MediaThumb({ m, onOpen }: { m: Message; onOpen: () => void }) {
  const a = m.attachment ?? {}
  const src = usePieceUrls([a.thumb_path ?? (m.kind === 'image' ? a.path : null)])[a.thumb_path ?? a.path ?? '']
  const ratio = a.width && a.height ? Math.min(Math.max(a.width / a.height, 0.6), 1.8) : 1
  return (
    <button onClick={onOpen} className="relative block w-[240px] max-w-full overflow-hidden rounded-xl bg-black/10" style={{ aspectRatio: String(ratio) }}>
      {src ? (
        <img src={src} alt={a.name ?? 'Foto'} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="grid h-full w-full place-items-center opacity-50">
          <Icon name={m.kind === 'video' ? 'play' : 'image'} size={28} />
        </span>
      )}
      {m.kind === 'video' && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-black/55 text-white">
            <Icon name="play" size={18} className="translate-x-px fill-white" />
          </span>
          {a.duration ? <span className="absolute bottom-2 right-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">{formatDuration(a.duration)}</span> : null}
        </span>
      )}
    </button>
  )
}

/** Reproductor de notas de voz. */
function VoicePlayer({ m, mine }: { m: Message; mine: boolean }) {
  const path = m.attachment?.path
  const src = usePieceUrls([path])[path ?? '']
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const total = m.attachment?.duration || 0

  const toggle = () => {
    const el = audio.current
    if (!el) return
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }
  const pct = total ? Math.min(100, (time / total) * 100) : 0

  return (
    <div className="flex w-[230px] max-w-full items-center gap-2.5">
      {src && (
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false)
            setTime(0)
          }}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        />
      )}
      <button
        onClick={toggle}
        disabled={!src}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition disabled:opacity-40 ${mine ? 'bg-[#fff] text-[#0b1626]' : 'bg-[#18375d] text-white'}`}
        aria-label={playing ? 'Pausar' : 'Reproducir'}
      >
        <Icon name={playing ? 'pause' : 'play'} size={16} className={playing ? '' : 'translate-x-px fill-current'} strokeWidth={playing ? 2.6 : 1.8} />
      </button>
      <div className="min-w-0 flex-1">
        <div
          className={`relative h-1.5 cursor-pointer rounded-full ${mine ? 'bg-white/25' : 'bg-slate-300'}`}
          onClick={(e) => {
            const el = audio.current
            if (!el || !total) return
            const r = e.currentTarget.getBoundingClientRect()
            el.currentTime = ((e.clientX - r.left) / r.width) * total
          }}
        >
          <div className={`absolute inset-y-0 left-0 rounded-full ${mine ? 'bg-cyan-300' : 'bg-cyan-500'}`} style={{ width: `${pct}%` }} />
        </div>
        <p className={`mt-1 flex items-center gap-1 text-[11px] ${mine ? 'text-white/70' : 'text-slate-500'}`}>
          <Icon name="mic" size={11} /> {formatDuration(playing || time ? time : total)}
        </p>
      </div>
    </div>
  )
}

/** Foto o video a pantalla completa. */
function MediaViewer({ m, onClose }: { m: Message; onClose: () => void }) {
  const { toast } = useApp()
  const a = m.attachment ?? {}
  const urls = usePieceUrls([a.path, a.thumb_path])
  const full = a.path ? urls[a.path] : undefined

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const download = async () => {
    if (!a.path) return
    try {
      const url = await api.pieceDownloadUrl(a.path, a.name ?? `foto.${a.path.split('.').pop()}`)
      const link = document.createElement('a')
      link.href = url
      link.download = a.name ?? ''
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (e) {
      toast(errorText(e), 'error')
    }
  }

  return createPortal(
    <div className="theme-fixed fixed inset-0 z-[60] flex flex-col bg-[#05080f]/[0.97] text-white" onClick={onClose}>
      <header className="flex items-center gap-2 px-3 py-2.5 sm:px-5" onClick={(e) => e.stopPropagation()}>
        <p className="min-w-0 flex-1 truncate text-sm text-white/80">{m.body || a.name}</p>
        <button onClick={download} className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white" title="Descargar">
          <Icon name="download" size={19} />
        </button>
        <button onClick={onClose} className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Cerrar">
          <Icon name="x" size={21} />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2 sm:p-6">
        {!full ? (
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        ) : m.kind === 'video' ? (
          <video src={full} controls autoPlay playsInline className="max-h-full max-w-full rounded-lg" onClick={(e) => e.stopPropagation()} />
        ) : (
          <img src={full} alt="" className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
        )}
      </div>
    </div>,
    document.body,
  )
}

// ---------------------------------------------------------------------
// Grabación de notas de voz
// ---------------------------------------------------------------------

function pickAudioMime() {
  const options = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']
  return options.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ?? ''
}

const canRecord = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

function useRecorder(onDone: (blob: Blob, mime: string, seconds: number) => void) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; chunks: Blob[]; started: number; send: boolean; timer: number } | null>(null)

  const finish = (send: boolean) => {
    const r = rec.current
    if (!r) return
    r.send = send
    clearInterval(r.timer)
    if (r.mr.state !== 'inactive') r.mr.stop()
  }

  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mime = pickAudioMime()
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    const state = { mr, stream, chunks: [] as Blob[], started: Date.now(), send: false, timer: 0 }
    mr.ondataavailable = (e) => e.data.size && state.chunks.push(e.data)
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      setRecording(false)
      const secs = (Date.now() - state.started) / 1000
      if (state.send && state.chunks.length && secs >= 0.8) {
        const type = mr.mimeType || mime || 'audio/webm'
        onDone(new Blob(state.chunks, { type }), type, secs)
      }
      rec.current = null
    }
    state.timer = window.setInterval(() => {
      const s = (Date.now() - state.started) / 1000
      setSeconds(s)
      if (s >= MAX_AUDIO_SECONDS) finish(true)
    }, 250)
    rec.current = state
    mr.start(250)
    setSeconds(0)
    setRecording(true)
  }

  useEffect(() => () => finish(false), [])
  return { recording, seconds, start, stop: () => finish(true), cancel: () => finish(false) }
}

// ---------------------------------------------------------------------
// Caja para escribir
// ---------------------------------------------------------------------

function Composer({
  dropped,
  onDroppedHandled,
  reply,
  onCancelReply,
  compact,
}: {
  dropped: File[] | null
  onDroppedHandled: () => void
  reply: MessageReply | null
  onCancelReply: () => void
  compact: boolean
}) {
  const { db, actions, clientName, toast, member, userId } = useApp()
  const [body, setBodyState] = useState(draft.body)
  const [taskId, setTaskIdState] = useState(draft.taskId)
  const setBody = (v: string) => {
    draft.body = v
    setBodyState(v)
  }
  const setTaskId = (v: string) => {
    draft.taskId = v
    setTaskIdState(v)
  }
  const [sending, setSending] = useState(false)
  const [panel, setPanel] = useState<'none' | 'stickers' | 'emojis'>('none')
  const [upload, setUpload] = useState<{ label: string; pct: number } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const openTasks = db.tasks.filter((t) => t.stage !== 'aprobado').sort((a, b) => a.title.localeCompare(b.title))
  const linked = taskId || null
  const [showLink, setShowLink] = useState(false)

  // Al elegir "Responder" el cursor va directo a la caja para escribir
  useEffect(() => {
    if (reply) textRef.current?.focus()
  }, [reply])

  /** Se toma la respuesta pendiente y se limpia, así no queda pegada al próximo mensaje. */
  // se lee del borrador (no de este render) para que un audio grabado tome la respuesta vigente al terminar
  const takeReply = () => {
    const r = draft.reply
    if (r) onCancelReply()
    return r
  }

  const recorder = useRecorder(async (blob, mime, secs) => {
    setUpload({ label: 'Enviando audio', pct: 0 })
    const r = takeReply()
    try {
      await actions.sendAudio(blob, mime, secs, linked, (pct) => setUpload({ label: 'Enviando audio', pct }), r)
      setTaskId('')
    } catch (e) {
      toast(`No se pudo enviar el audio: ${errorText(e)}`, 'error')
    } finally {
      setUpload(null)
    }
  })

  const send = async () => {
    const text = body.trim()
    if (!text || sending) return
    setSending(true)
    try {
      await actions.sendMessage(text, linked, reply)
      setBody('')
      setTaskId('')
      onCancelReply()
    } catch {
      /* el aviso ya lo muestra el guardado */
    } finally {
      setSending(false)
    }
  }

  /** Zumbido: si hay algo escrito, va como texto; si no, una frase al azar. */
  const buzz = async () => {
    if (sending) return
    setSending(true)
    try {
      const ok = await actions.sendBuzz(body, linked)
      if (ok) {
        setBody('')
        setTaskId('')
        buzzScreen()
      }
    } catch {
      /* el aviso ya lo muestra el guardado */
    } finally {
      setSending(false)
    }
  }

  const sendFiles = async (files: File[]) => {
    const list = files.filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'))
    if (!list.length || upload) return
    const caption = body.trim()
    setBody('')
    const r = takeReply()
    for (const [i, file] of list.entries()) {
      const label = `Enviando ${file.type.startsWith('video/') ? 'video' : 'foto'}${list.length > 1 ? ` ${i + 1} de ${list.length}` : ''}`
      setUpload({ label, pct: 0 })
      try {
        await actions.sendMedia(file, i === 0 ? caption : '', linked, (pct) => setUpload({ label, pct }), i === 0 ? r : null)
      } catch (e) {
        toast(`No se pudo enviar "${file.name}": ${errorText(e)}`, 'error')
      }
    }
    setUpload(null)
    setTaskId('')
  }

  useEffect(() => {
    if (!dropped) return
    sendFiles(dropped)
    onDroppedHandled()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropped])

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    e.preventDefault()
    sendFiles(files)
  }

  const startRecording = async () => {
    setPanel('none')
    try {
      await recorder.start()
    } catch {
      toast('No se pudo usar el micrófono. Permitilo desde el candado al lado de la dirección y probá de nuevo.', 'error')
    }
  }

  const insertEmoji = (emoji: string) => {
    const el = textRef.current
    const start = el?.selectionStart ?? body.length
    const end = el?.selectionEnd ?? body.length
    setBody(body.slice(0, start) + emoji + body.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + emoji.length, start + emoji.length)
    })
  }

  return (
    <div className={`relative border-t border-slate-100 bg-slate-50/70 ${compact ? 'p-2' : 'p-3'}`}>
      {reply && (
        <div className="mb-2 flex items-stretch gap-2 rounded-xl border border-slate-200 bg-white p-1.5 pl-0 shadow-sm">
          <span className="w-1 shrink-0 rounded-full bg-cyan-500" />
          <div className="min-w-0 flex-1 py-0.5 text-xs">
            <p className="flex items-center gap-1 font-semibold text-[#18375d]">
              <Icon name="reply" size={12} /> Respondiendo a {reply.author_id === userId ? 'vos' : (member(reply.author_id)?.name ?? 'Alguien')}
            </p>
            <p className="line-clamp-2 whitespace-pre-wrap break-words text-slate-500">{reply.preview}</p>
          </div>
          <button onClick={onCancelReply} className="self-start rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cancelar respuesta" title="Cancelar (Esc)">
            <Icon name="x" size={15} />
          </button>
        </div>
      )}
      {panel !== 'none' && (
        <div className="mb-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center gap-1">
            {(['stickers', 'emojis'] as const).map((p) => (
              <button key={p} onClick={() => setPanel(p)} className={`rounded-lg px-3 py-1 text-xs font-semibold ${panel === p ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}>
                {p === 'stickers' ? 'Stickers' : 'Emojis'}
              </button>
            ))}
            <button onClick={() => setPanel('none')} className="ml-auto rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cerrar">
              <Icon name="x" size={16} />
            </button>
          </div>
          {panel === 'stickers' ? (
            <div className="grid max-h-[22dvh] grid-cols-5 gap-1 overflow-y-auto p-1 sm:max-h-64 sm:gap-2">
              {STICKERS.map((s) => (
                <button
                  key={s.id}
                  onClick={async () => {
                    setPanel('none')
                    const r = takeReply()
                    try {
                      await actions.sendSticker(s.id, linked, r)
                      setTaskId('')
                    } catch (e) {
                      toast(`No se pudo enviar el sticker: ${errorText(e)}`, 'error')
                    }
                  }}
                  className="grid place-items-center rounded-xl p-1 transition hover:scale-105 hover:bg-slate-50 sm:p-1.5"
                  title={s.label}
                >
                  <span className="block w-full max-w-[72px]">
                    <Sticker id={s.id} size="100%" />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1 sm:grid-cols-14">
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => insertEmoji(e)} className="rounded-lg p-1.5 text-xl hover:bg-slate-100">
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {upload && (
        <div className="mb-2 flex items-center gap-3 rounded-xl bg-cyan-50 px-3 py-2 text-xs text-cyan-900">
          <span className="shrink-0">{upload.label}…</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cyan-100">
            <div className="h-full rounded-full bg-cyan-500 transition-all" style={{ width: `${Math.max(5, upload.pct)}%` }} />
          </div>
          <span className="w-8 text-right font-semibold">{upload.pct}%</span>
        </div>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : []
          e.target.value = ''
          sendFiles(files)
        }}
      />

      {recorder.recording ? (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-white px-3 py-2">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
          <span className="text-sm font-medium tabular-nums text-slate-800">{formatDuration(recorder.seconds)}</span>
          <span className="hidden text-xs text-slate-400 sm:inline">Grabando… (máx. 3 min)</span>
          <button onClick={recorder.cancel} className="ml-auto rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-rose-600" title="Cancelar" aria-label="Cancelar audio">
            <Icon name="trash" size={18} />
          </button>
          <Button onClick={recorder.stop} aria-label="Enviar audio">
            <Icon name="send" size={16} /> Enviar
          </Button>
        </div>
      ) : (
        <div className="flex items-end gap-1.5">
          <button
            onClick={() => setPanel(panel === 'none' ? 'stickers' : 'none')}
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition ${panel !== 'none' ? 'bg-cyan-100 text-cyan-800' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'}`}
            title="Stickers y emojis"
            aria-label="Stickers y emojis"
          >
            <Icon name="smile" size={20} />
          </button>
          <button
            onClick={() => fileInput.current?.click()}
            disabled={!!upload}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
            title="Mandar foto o video (también podés pegar una captura con Ctrl+V)"
            aria-label="Mandar foto o video"
          >
            <Icon name="paperclip" size={19} />
          </button>
          <button
            onClick={buzz}
            disabled={sending}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-amber-100 hover:text-amber-700 disabled:opacity-40"
            title="Mandar un zumbido: le sacude la pantalla y le suena. Si escribís algo antes, va como texto del zumbido."
            aria-label="Mandar un zumbido"
          >
            <Icon name="bell" size={19} />
          </button>
          <textarea
            ref={textRef}
            rows={1}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onPaste={onPaste}
            onFocus={() => setPanel('none')}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && reply) {
                e.preventDefault()
                e.stopPropagation()
                onCancelReply()
                return
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            placeholder={reply ? 'Escribí tu respuesta…' : 'Escribí un mensaje…'}
            className="max-h-32 min-h-10 min-w-0 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-cyan-400"
          />
          {body.trim() || !canRecord() ? (
            <Button onClick={send} disabled={!body.trim() || sending} aria-label="Enviar" className="h-10">
              <Icon name="send" size={16} />
            </Button>
          ) : (
            <Button onClick={startRecording} disabled={!!upload} aria-label="Grabar audio" title="Grabar audio" className="h-10">
              <Icon name="mic" size={17} />
            </Button>
          )}
        </div>
      )}

      {compact && !showLink && !taskId ? (
        <button onClick={() => setShowLink(true)} className="mt-1.5 flex items-center gap-1.5 px-1 text-[11px] text-slate-400 hover:text-slate-700">
          <Icon name="link" size={12} /> Vincular a una tarea
        </button>
      ) : (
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
      )}
    </div>
  )
}
