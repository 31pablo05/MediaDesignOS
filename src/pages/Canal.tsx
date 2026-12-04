import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type DragEvent } from 'react'
import { createPortal } from 'react-dom'
import { AlertsBanner } from '../components/AlertsSetup'
import { STICKERS, Sticker } from '../components/chat/Stickers'
import { Avatar, Button, Card, EmptyState, Icon, PageHeader } from '../components/ui'
import { api } from '../data/api'
import { localDay, relativeTime, shortDate, timeOf } from '../lib/dates'
import { formatDuration, usePieceUrls } from '../lib/media'
import { messagePreview } from '../lib/messages'
import type { Message } from '../lib/types'
import { errorText, useApp } from '../state/store'

const EMOJIS = ['👍', '👌', '🙌', '👏', '🔥', '💯', '✅', '❌', '⚠️', '⏰', '📌', '📷', '🎬', '🎨', '💡', '🚀', '😂', '😅', '😍', '🥳', '😮', '🤔', '😴', '☕', '❤️', '💪', '🙏', '👀']
const MAX_AUDIO_SECONDS = 180

/** Canal del equipo: mensajes, fotos, audios y stickers, con tarea vinculada y mensajes fijados. */
export default function Canal() {
  const { db, markChatSeen } = useApp()
  const messages = useMemo(() => [...db.messages].sort((a, b) => a.created_at.localeCompare(b.created_at)), [db.messages])
  const pinned = messages.filter((m) => m.pinned)
  const endRef = useRef<HTMLDivElement>(null)
  const [viewer, setViewer] = useState<Message | null>(null)
  const [dropped, setDropped] = useState<File[] | null>(null)
  const [dragOver, setDragOver] = useState(false)

  useEffect(() => {
    markChatSeen()
    endRef.current?.scrollIntoView({ block: 'end' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length])

  const onDrop = (e: DragEvent) => {
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'))
    if (!files.length) return
    e.preventDefault()
    setDropped(files)
  }

  let lastDay = ''
  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col sm:h-[calc(100dvh-8.5rem)]">
      {/* en el celu se oculta la bajada para dejarle más lugar al chat */}
      <div className="max-sm:[&_p]:hidden">
        <PageHeader title="Canal del equipo" icon="message" subtitle="Lo de trabajo, acá. Vinculá la tarea y fijá lo importante; WhatsApp queda para lo demás." />
      </div>

      <AlertsBanner />

      {pinned.length > 0 && (
        <Card className="mb-3 border-amber-200 bg-amber-50/70 px-4 py-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">📌 Fijados</p>
          <ul className="max-h-16 space-y-1 overflow-y-auto sm:max-h-none">
            {pinned.map((m) => (
              <li key={m.id} className="text-sm text-amber-950 max-sm:line-clamp-1">
                {messagePreview(m)}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className={`relative flex min-h-0 flex-1 flex-col overflow-hidden transition ${dragOver ? 'ring-4 ring-cyan-200' : ''}`}>
        <div
          className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5"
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
                <MessageRow m={m} onOpen={setViewer} />
              </div>
            )
          })}
          <div ref={endRef} />
        </div>
        <Composer dropped={dropped} onDroppedHandled={() => setDropped(null)} />
        {dragOver && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-cyan-50/80 text-sm font-semibold text-cyan-800">Soltá la foto para mandarla</div>
        )}
      </Card>

      {viewer && <MediaViewer m={viewer} onClose={() => setViewer(null)} />}
    </div>
  )
}

function MessageRow({ m, onOpen }: { m: Message; onOpen: (m: Message) => void }) {
  const { member, userId, actions, db, openTask } = useApp()
  const task = db.tasks.find((t) => t.id === m.task_id)
  const mine = m.author_id === userId
  const kind = m.kind ?? 'text'
  const bubble = `rounded-2xl text-left text-sm ${mine ? 'rounded-tr-sm bg-[#18375d] text-white' : 'rounded-tl-sm bg-slate-100 text-slate-800'}`

  const taskChip = task && (
    <button
      onClick={() => openTask(task.id)}
      className={`mt-1.5 flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium ${mine ? 'theme-fixed bg-white/15 text-cyan-200 hover:bg-white/25' : 'bg-white text-[#18375d] hover:bg-cyan-50'}`}
    >
      <Icon name="check" size={13} /> {task.title}
    </button>
  )

  return (
    <div className={`group flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
      <Avatar member={member(m.author_id)} size={30} />
      <div className={`max-w-[85%] sm:max-w-[70%] ${mine ? 'items-end text-right' : ''} flex flex-col`}>
        <p className="mb-0.5 text-xs text-slate-400">
          <b className="text-slate-600">{member(m.author_id)?.name}</b> · {timeOf(m.created_at)}
          {m.pinned && ' · 📌'}
        </p>

        {kind === 'sticker' && (
          <div className="py-1">
            <Sticker id={m.attachment?.sticker ?? ''} size={128} />
            {task && <div className="max-w-[200px]">{taskChip}</div>}
          </div>
        )}

        {(kind === 'image' || kind === 'video') && (
          <div className={`${bubble} p-1.5`}>
            <MediaThumb m={m} onOpen={() => onOpen(m)} />
            {(m.body || task) && (
              <div className="whitespace-pre-wrap px-2 pb-1 pt-1.5">
                {m.body}
                {taskChip}
              </div>
            )}
          </div>
        )}

        {kind === 'audio' && (
          <div className={`${bubble} px-3 py-2`}>
            <VoicePlayer m={m} mine={mine} />
            {taskChip}
          </div>
        )}

        {kind === 'text' && (
          <div className={`${bubble} whitespace-pre-wrap px-3.5 py-2`}>
            {m.body}
            {taskChip}
          </div>
        )}

        <div className={`mt-0.5 flex gap-2 text-[11px] text-slate-400 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ${mine ? 'justify-end' : ''}`}>
          <button onClick={() => actions.togglePin(m)} className="hover:text-amber-600">
            {m.pinned ? 'Desfijar' : 'Fijar'}
          </button>
          {mine && (
            <button onClick={() => confirm('¿Borrar este mensaje?') && actions.deleteMessage(m)} className="hover:text-rose-600">
              Borrar
            </button>
          )}
          <span>{relativeTime(m.created_at)}</span>
        </div>
      </div>
    </div>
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

function Composer({ dropped, onDroppedHandled }: { dropped: File[] | null; onDroppedHandled: () => void }) {
  const { db, actions, clientName, toast } = useApp()
  const [body, setBody] = useState('')
  const [taskId, setTaskId] = useState('')
  const [sending, setSending] = useState(false)
  const [panel, setPanel] = useState<'none' | 'stickers' | 'emojis'>('none')
  const [upload, setUpload] = useState<{ label: string; pct: number } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const openTasks = db.tasks.filter((t) => t.stage !== 'aprobado').sort((a, b) => a.title.localeCompare(b.title))
  const linked = taskId || null

  const recorder = useRecorder(async (blob, mime, secs) => {
    setUpload({ label: 'Enviando audio', pct: 0 })
    try {
      await actions.sendAudio(blob, mime, secs, linked, (pct) => setUpload({ label: 'Enviando audio', pct }))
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
      await actions.sendMessage(text, linked)
      setBody('')
      setTaskId('')
    } finally {
      setSending(false)
    }
  }

  const sendFiles = async (files: File[]) => {
    const list = files.filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'))
    if (!list.length || upload) return
    const caption = body.trim()
    setBody('')
    for (const [i, file] of list.entries()) {
      const label = `Enviando ${file.type.startsWith('video/') ? 'video' : 'foto'}${list.length > 1 ? ` ${i + 1} de ${list.length}` : ''}`
      setUpload({ label, pct: 0 })
      try {
        await actions.sendMedia(file, i === 0 ? caption : '', linked, (pct) => setUpload({ label, pct }))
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
    <div className="relative border-t border-slate-100 bg-slate-50/70 p-3">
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
                    try {
                      await actions.sendSticker(s.id, linked)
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
          <textarea
            ref={textRef}
            rows={1}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onPaste={onPaste}
            onFocus={() => setPanel('none')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            placeholder="Escribí un mensaje…"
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
