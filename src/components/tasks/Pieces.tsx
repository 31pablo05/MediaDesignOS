import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../../data/api'
import { fileSize, formatDuration, MAX_FILE_MB, usePieceUrls } from '../../lib/media'
import type { Task, TaskFile } from '../../lib/types'
import { useApp, type UploadProgress } from '../../state/store'
import { Button, Icon } from '../ui'

/** Piezas de una tarea: placas, carruseles y reels subidos desde la compu o el celu. */
export function PiecesPanel({ task }: { task: Task }) {
  const { db, actions, member } = useApp()
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<UploadProgress | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [viewer, setViewer] = useState<{ list: TaskFile[]; index: number } | null>(null)
  const [showOld, setShowOld] = useState(false)

  const files = db.task_files
    .filter((f) => f.task_id === task.id)
    .sort((a, b) => b.version - a.version || a.position - b.position || a.created_at.localeCompare(b.created_at))
  const curV = task.current_version
  const current = files.filter((f) => f.version === curV)
  const older = files.filter((f) => f.version !== curV)
  const oldVersions = [...new Set(older.map((f) => f.version))]
  // Si se pidieron cambios y todavía no hay piezas nuevas, la versión anterior queda a la vista
  const oldOpen = showOld || current.length === 0
  const uploading = progress !== null

  const upload = async (list: FileList | File[] | null) => {
    const picked = Array.from(list ?? [])
    if (picked.length === 0 || uploading) return
    setProgress({ index: 0, total: picked.length, name: picked[0].name, pct: 0 })
    try {
      await actions.addPieces(task, picked, setProgress)
    } finally {
      setProgress(null)
    }
  }

  return (
    <section
      className={`rounded-2xl border bg-white p-4 transition ${dragOver ? 'border-cyan-400 ring-4 ring-cyan-100' : 'border-slate-200/80'}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return
        e.preventDefault()
        setDragOver(false)
        upload(e.dataTransfer.files)
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Icon name="image" size={16} className="text-slate-500" /> Piezas
          {current.length > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">{current.length}</span>}
        </h3>
        {files.length > 0 && (
          <Button size="sm" variant="ghost" disabled={uploading} onClick={() => input.current?.click()}>
            <Icon name="upload" size={14} /> Subir
          </Button>
        )}
      </div>

      <input
        ref={input}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : []
          e.target.value = ''
          upload(list)
        }}
      />

      {progress && (
        <div className="mb-3 rounded-xl bg-cyan-50 px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-cyan-900">
            <span className="truncate">
              {progress.total > 1 && `Subiendo ${progress.index + 1} de ${progress.total} · `}
              {progress.name}
            </span>
            <span className="shrink-0 font-semibold">{progress.pct < 100 ? `${progress.pct}%` : 'Guardando…'}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-cyan-100">
            <div className="h-full rounded-full bg-cyan-500 transition-all" style={{ width: `${Math.max(4, progress.pct)}%` }} />
          </div>
        </div>
      )}

      {files.length === 0 ? (
        <button
          disabled={uploading}
          onClick={() => input.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-200 px-4 py-7 text-center transition hover:border-cyan-300 hover:bg-cyan-50/40"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-50 text-cyan-700">
            <Icon name="upload" size={20} />
          </span>
          <span className="text-sm font-medium text-slate-700">Subí la placa, el carrusel o el reel</span>
          <span className="text-xs text-slate-400">
            Arrastrá los archivos acá o tocá para elegirlos · Imágenes y videos de hasta {MAX_FILE_MB} MB
          </span>
        </button>
      ) : (
        <>
          {current.length > 0 ? (
            <>
              {older.length > 0 && <p className="mb-2 text-xs font-medium text-slate-500">Versión {curV} · la actual</p>}
              <PieceGrid files={current} onOpen={(i) => setViewer({ list: current, index: i })} />
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-violet-50 px-3 py-2.5 text-sm text-violet-900">
              <span>Se pidieron cambios: subí acá la versión {curV}.</span>
              <Button size="sm" disabled={uploading} onClick={() => input.current?.click()}>
                <Icon name="upload" size={14} /> Subir versión {curV}
              </Button>
            </div>
          )}
          {older.length > 0 && (
            <div className={current.length > 0 ? 'mt-3 border-t border-slate-100 pt-3' : 'mt-3'}>
              {current.length > 0 && (
                <button onClick={() => setShowOld((v) => !v)} className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
                  <Icon name={oldOpen ? 'chevronDown' : 'chevronRight'} size={14} />
                  Versiones anteriores ({older.length})
                </button>
              )}
              {oldOpen &&
                oldVersions.map((v) => {
                  const list = older.filter((f) => f.version === v)
                  return (
                    <div key={v} className="mt-2">
                      <p className="mb-1.5 text-xs text-slate-400">Versión {v}{current.length === 0 && v === oldVersions[0] ? ' · la que se revisó' : ''}</p>
                      <PieceGrid files={list} onOpen={(i) => setViewer({ list, index: i })} faded={current.length > 0} />
                    </div>
                  )
                })}
            </div>
          )}
          {current.length > 0 && (
            <p className="mt-2 text-[11px] text-slate-400">
              Subió {member(current[0].created_by)?.name ?? '—'} · Tocá una pieza para verla completa
            </p>
          )}
        </>
      )}

      {viewer && (
        <Lightbox
          files={viewer.list}
          start={viewer.index}
          onClose={() => setViewer(null)}
          onDelete={async (f) => {
            await actions.removePieces([f])
            setViewer((v) => {
              if (!v) return null
              const list = v.list.filter((x) => x.id !== f.id)
              return list.length ? { list, index: Math.min(v.index, list.length - 1) } : null
            })
          }}
        />
      )}
    </section>
  )
}

function PieceGrid({ files, onOpen, faded }: { files: TaskFile[]; onOpen: (index: number) => void; faded?: boolean }) {
  const urls = usePieceUrls(files.map((f) => f.thumb_path ?? (f.kind === 'image' ? f.path : null)))
  const numbered = files.length > 1
  return (
    <div className={`grid grid-cols-3 gap-2 sm:grid-cols-4 ${faded ? 'opacity-70' : ''}`}>
      {files.map((f, i) => {
        const src = urls[f.thumb_path ?? f.path]
        return (
          <button
            key={f.id}
            onClick={() => onOpen(i)}
            className="group relative aspect-[4/5] overflow-hidden rounded-xl bg-slate-100 outline-none ring-cyan-400 focus-visible:ring-2"
            title={f.name ?? ''}
          >
            {src ? (
              <img src={src} alt={f.name ?? ''} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />
            ) : (
              <span className="grid h-full w-full place-items-center text-slate-300">
                <Icon name={f.kind === 'video' ? 'play' : 'image'} size={26} />
              </span>
            )}
            {f.kind === 'video' && (
              <>
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm">
                    <Icon name="play" size={16} className="translate-x-px fill-white" />
                  </span>
                </span>
                {f.duration ? (
                  <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">{formatDuration(f.duration)}</span>
                ) : null}
              </>
            )}
            {numbered && <span className="absolute left-1.5 top-1.5 grid h-5 min-w-5 place-items-center rounded-md bg-black/55 px-1 text-[10px] font-bold text-white">{i + 1}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Visor a pantalla completa: flechas, deslizar en el celu, descargar y borrar. */
function Lightbox({ files, start, onClose, onDelete }: { files: TaskFile[]; start: number; onClose: () => void; onDelete: (f: TaskFile) => Promise<void> }) {
  const { member, toast } = useApp()
  const [index, setIndex] = useState(start)
  const [busy, setBusy] = useState(false)
  const swipe = useRef<number | null>(null)
  const f = files[Math.min(index, files.length - 1)]
  const neighbours = [f, files[index + 1], files[index - 1]].filter(Boolean) as TaskFile[]
  const urls = usePieceUrls(neighbours.flatMap((x) => [x.path, x.thumb_path]))
  const go = (d: number) => setIndex((i) => (i + d + files.length) % files.length)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else return
      // que el Escape no cierre también el panel de la tarea
      e.stopImmediatePropagation()
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey, true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = prev
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files.length, onClose])

  if (!f) return null
  const full = urls[f.path]
  const thumb = f.thumb_path ? urls[f.thumb_path] : undefined

  const download = async () => {
    try {
      const url = await api.pieceDownloadUrl(f.path, f.name ?? `pieza.${f.path.split('.').pop()}`)
      const a = document.createElement('a')
      a.href = url
      a.download = f.name ?? ''
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo descargar', 'error')
    }
  }

  const onDown = (e: RPointerEvent) => {
    if (e.pointerType !== 'mouse') swipe.current = e.clientX
  }
  const onUp = (e: RPointerEvent) => {
    if (swipe.current === null) return
    const dx = e.clientX - swipe.current
    swipe.current = null
    if (Math.abs(dx) > 50 && files.length > 1) go(dx < 0 ? 1 : -1)
  }

  const meta = [f.width && f.height ? `${f.width}×${f.height}` : null, f.duration ? formatDuration(f.duration) : null, f.size ? fileSize(f.size) : null]
    .filter(Boolean)
    .join(' · ')

  return createPortal(
    <div className="theme-fixed fixed inset-0 z-[60] flex flex-col bg-[#05080f]/[0.97] text-white" onMouseDown={(e) => e.stopPropagation()}>
      <header className="flex items-center gap-2 px-3 py-2.5 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            {files.length > 1 && <span className="mr-2 text-white/60">{index + 1} / {files.length}</span>}
            {f.name}
          </p>
          <p className="truncate text-xs text-white/50">
            Versión {f.version} · {member(f.created_by)?.name ?? '—'}
            {meta && ` · ${meta}`}
          </p>
        </div>
        <button onClick={download} className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white" title="Descargar">
          <Icon name="download" size={19} />
        </button>
        <button
          disabled={busy}
          onClick={async () => {
            if (!confirm('¿Borrar esta pieza? No se puede deshacer.')) return
            setBusy(true)
            try {
              await onDelete(f)
            } finally {
              setBusy(false)
            }
          }}
          className="rounded-lg p-2 text-white/80 hover:bg-rose-500/20 hover:text-rose-300"
          title="Borrar"
        >
          <Icon name="trash" size={19} />
        </button>
        <button onClick={onClose} className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Cerrar">
          <Icon name="x" size={21} />
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center px-2 pb-2 sm:px-16" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (swipe.current = null)}>
        {f.kind === 'video' ? (
          full ? (
            <video key={f.id} src={full} poster={thumb} controls autoPlay playsInline loop className="max-h-full max-w-full rounded-lg bg-black" />
          ) : (
            <Loading thumb={thumb} />
          )
        ) : full ? (
          <img key={f.id} src={full} alt={f.name ?? ''} className="max-h-full max-w-full select-none rounded-lg object-contain" draggable={false} />
        ) : (
          <Loading thumb={thumb} />
        )}

        {files.length > 1 && (
          <>
            <button onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-2.5 hover:bg-white/20 sm:block" aria-label="Anterior">
              <Icon name="chevronLeft" size={22} />
            </button>
            <button onClick={() => go(1)} className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-2.5 hover:bg-white/20 sm:block" aria-label="Siguiente">
              <Icon name="chevronRight" size={22} />
            </button>
          </>
        )}
      </div>

      {files.length > 1 && (
        <div className="flex justify-center gap-1.5 overflow-x-auto px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-1">
          {files.map((x, i) => (
            <button key={x.id} onClick={() => setIndex(i)} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'}`} aria-label={`Pieza ${i + 1}`} />
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}

function Loading({ thumb }: { thumb?: string }) {
  return (
    <div className="relative grid place-items-center">
      {thumb && <img src={thumb} alt="" className="max-h-[70dvh] max-w-full rounded-lg opacity-60 blur-[2px]" />}
      <span className="absolute h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
    </div>
  )
}
