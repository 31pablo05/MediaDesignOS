import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, Modal, PageHeader } from '../components/ui'
import { api } from '../data/api'
import { useApp } from '../state/store'
import { AlertsCard } from '../components/AlertsSetup'
import { InstallAppCard } from '../components/InstallApp'
import { ThemeCard } from '../components/ThemeSwitch'
import { MascotCard } from '../components/mascot/MascotCard'
import { BackupCard } from '../components/BackupCard'
import { fileSize, mb, STORAGE_LIMIT_MB } from '../lib/media'
import type { TaskFile } from '../lib/types'

export default function Configuracion() {
  const { mode, members, online, resetDemo, me } = useApp()
  return (
    <div className="max-w-3xl">
      <PageHeader title="Configuración" icon="settings" />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Conexión" icon="link" />
          <div className="p-5">
            {mode === 'demo' ? (
              <>
                <Badge className="bg-amber-100 text-amber-800">Modo demo</Badge>
                <p className="mt-3 text-sm text-slate-600">
                  Los datos son de ejemplo y viven solo en este navegador. Para usarlo de verdad con Yamila, conectá Supabase siguiendo el README: creás el proyecto, corrés <code className="rounded bg-slate-100 px-1">supabase/schema.sql</code> y{' '}
                  <code className="rounded bg-slate-100 px-1">supabase/alta-equipo.sql</code>, y completás el archivo <code className="rounded bg-slate-100 px-1">.env</code>.
                </p>
                <Button
                  variant="secondary"
                  className="mt-4"
                  onClick={() => {
                    if (confirm('¿Volver a los datos de ejemplo? Se pierde lo que cargaste en el demo.')) resetDemo()
                  }}
                >
                  Reiniciar datos de ejemplo
                </Button>
              </>
            ) : (
              <>
                <Badge className="bg-emerald-100 text-emerald-700">Conectado a Supabase</Badge>
                <p className="mt-3 text-sm text-slate-600">Todo lo que cargan se guarda en la base compartida y se sincroniza en vivo entre sus computadoras y celulares.</p>
              </>
            )}
          </div>
        </Card>

        <ProfilePhoto />
        <MascotCard />
        <ThemeCard />
        <InstallAppCard />
        <AlertsCard />
        <PiecesStorage />
        <BackupCard />
        {mode === 'supabase' && <ChangePassword />}

        <Card>
          <CardHeader title="Equipo" icon="users" />
          <ul className="divide-y divide-slate-100">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar member={m} size={36} />
                <div className="flex-1">
                  <p className="font-medium text-slate-900">
                    {m.name} {m.id === me.id && <span className="text-xs text-slate-400">(vos)</span>}
                  </p>
                  <p className="text-xs text-slate-500">{m.role === 'admin' ? 'Admin — puede aprobar como excepción' : 'Integrante'}</p>
                </div>
                <Badge className={online.includes(m.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}>{online.includes(m.id) ? 'En línea' : 'Desconectado'}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Reglas de uso" icon="check" />
          <ul className="list-disc space-y-2 py-4 pl-10 pr-5 text-sm text-slate-600">
            <li>El estado oficial de un trabajo es el que figura acá, no el de WhatsApp.</li>
            <li>Si un cliente pide algo por WhatsApp, se captura con Ctrl + K y queda en el Inbox.</li>
            <li>Quien hace una pieza la envía a revisión; aprueba o pide cambios el otro.</li>
            <li>Una vez por semana, 15 minutos en la Vista global: vencidas, bloqueadas, en revisión y próximos 7 días.</li>
            <li>La pieza final (placa, carrusel o reel) se sube a la tarea para revisarla acá. Los editables y las tomas originales van como enlace a Canva, CapCut o Drive. Nunca se guardan contraseñas.</li>
          </ul>
        </Card>
      </div>
    </div>
  )
}

/** Cuánto espacio ocupan las piezas y atajos para liberarlo. */
function PiecesStorage() {
  const { db, actions, toast } = useApp()
  const [busy, setBusy] = useState(false)
  const tasks = new Map(db.tasks.map((t) => [t.id, t]))
  const files = db.task_files.filter((f) => tasks.has(f.task_id))
  const used = files.reduce((s, f) => s + (f.size || 0), 0)
  const pct = Math.min(100, (used / (STORAGE_LIMIT_MB * 1024 * 1024)) * 100)
  const published = files.filter((f) => {
    const t = tasks.get(f.task_id)!
    return t.stage === 'aprobado' && t.output_status === 'listo'
  })
  const oldVersions = files.filter((f) => f.version < tasks.get(f.task_id)!.current_version && !published.includes(f))
  const size = (list: TaskFile[]) => list.reduce((s, f) => s + (f.size || 0), 0)
  const videos = files.filter((f) => f.kind === 'video').length

  const clean = async (list: TaskFile[], what: string) => {
    if (!confirm(`¿Borrar ${list.length} pieza${list.length > 1 ? 's' : ''} (${fileSize(size(list))}) de ${what}? No se puede deshacer.`)) return
    setBusy(true)
    try {
      await actions.removePieces(list)
      toast(`Se liberaron ${fileSize(size(list))}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader title="Espacio para piezas" icon="image" />
      <div className="space-y-4 p-5">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="font-medium text-slate-800">
              {mb(used)} MB <span className="font-normal text-slate-400">de {STORAGE_LIMIT_MB / 1024} GB</span>
            </span>
            <span className="text-xs text-slate-500">
              {files.length - videos} {files.length - videos === 1 ? 'imagen' : 'imágenes'} · {videos} {videos === 1 ? 'video' : 'videos'}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={`h-full rounded-full ${pct > 85 ? 'bg-rose-500' : pct > 60 ? 'bg-amber-500' : 'bg-cyan-500'}`} style={{ width: `${Math.max(pct, used ? 1 : 0)}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Lo que ya está publicado o entregado vive en Instagram o en el Drive del cliente: conviene liberarlo una vez por mes. Los originales editables siguen en Canva o CapCut.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <CleanOption
            title="Trabajos publicados o entregados"
            count={published.length}
            size={size(published)}
            disabled={busy}
            onClick={() => clean(published, 'trabajos publicados o entregados')}
          />
          <CleanOption
            title="Versiones viejas (antes de los cambios)"
            count={oldVersions.length}
            size={size(oldVersions)}
            disabled={busy}
            onClick={() => clean(oldVersions, 'versiones viejas')}
          />
        </div>
      </div>
    </Card>
  )
}

function CleanOption({ title, count, size, disabled, onClick }: { title: string; count: number; size: number; disabled: boolean; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="text-xs text-slate-500">{count ? `${count} ${count === 1 ? 'pieza' : 'piezas'} · ${fileSize(size)}` : 'Nada para liberar'}</p>
      </div>
      <Button size="sm" variant="ghost" disabled={disabled || count === 0} onClick={onClick}>
        Liberar
      </Button>
    </div>
  )
}

function ChangePassword() {
  const { toast } = useApp()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [saving, setSaving] = useState(false)
  const error = pw && pw.length < 8 ? 'Mínimo 8 caracteres' : pw2 && pw !== pw2 ? 'Las contraseñas no coinciden' : null
  const save = async () => {
    setSaving(true)
    try {
      await api.updatePassword(pw)
      toast('Contraseña actualizada')
      setPw('')
      setPw2('')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo cambiar la contraseña', 'error')
    } finally {
      setSaving(false)
    }
  }
  return (
    <Card>
      <CardHeader title="Mi cuenta — cambiar contraseña" icon="lock" />
      <div className="grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Nueva contraseña">
          <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Repetila">
          <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
        <Button disabled={saving || !pw || !!error || pw !== pw2} onClick={save}>
          {saving ? 'Guardando…' : 'Cambiar'}
        </Button>
        {error && <p className="text-sm text-rose-600 sm:col-span-3">{error}</p>}
      </div>
    </Card>
  )
}

function ProfilePhoto() {
  const { me, actions, refreshMembers, toast } = useApp()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const closeCropper = () => {
    if (picked) URL.revokeObjectURL(picked)
    setPicked(null)
  }
  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    try {
      await fn()
      await refreshMembers()
      toast(ok)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo actualizar la foto', 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card>
      <CardHeader title="Mi foto de perfil" icon="users" />
      <div className="flex flex-wrap items-center gap-5 p-5">
        <Avatar member={me} size={80} />
        <div className="flex-1">
          <p className="text-sm text-slate-600">Aparece en el menú, las tareas, los comentarios y el canal. Al elegirla podés moverla y hacer zoom para encuadrarla.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => input.current?.click()}>
              {busy ? 'Subiendo…' : me.avatar_url ? 'Cambiar foto' : 'Subir foto'}
            </Button>
            {me.avatar_url && (
              <Button variant="ghost" disabled={busy} onClick={() => run(() => actions.removeAvatar(), 'Foto quitada')}>
                Quitar
              </Button>
            )}
          </div>
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) setPicked(URL.createObjectURL(file))
            }}
          />
          {picked && (
            <PhotoCropper
              src={picked}
              onCancel={closeCropper}
              onSave={(blob) => {
                closeCropper()
                run(() => actions.updateAvatar(blob), 'Foto actualizada')
              }}
            />
          )}
        </div>
      </div>
    </Card>
  )
}

const VIEW = 260
const OUT = 256

/** Editor para encuadrar la foto: arrastrar para mover, zoom con la barra o la rueda. */
function PhotoCropper({ src, onCancel, onSave }: { src: string; onCancel: () => void; onSave: (blob: Blob) => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [error, setError] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const i = new Image()
    i.onload = () => {
      const s = VIEW / Math.min(i.naturalWidth, i.naturalHeight)
      setPos({ x: (VIEW - i.naturalWidth * s) / 2, y: (VIEW - i.naturalHeight * s) / 2 })
      setImg(i)
    }
    i.onerror = () => setError(true)
    i.src = src
  }, [src])

  const scaleFor = (z: number) => (img ? (VIEW / Math.min(img.naturalWidth, img.naturalHeight)) * z : 1)
  const clamp = (x: number, y: number, z: number) => {
    if (!img) return { x, y }
    const s = scaleFor(z)
    return {
      x: Math.min(0, Math.max(VIEW - img.naturalWidth * s, x)),
      y: Math.min(0, Math.max(VIEW - img.naturalHeight * s, y)),
    }
  }
  const changeZoom = (z: number) => {
    const nz = Math.min(4, Math.max(1, z))
    // mantiene fijo el punto que está en el centro del círculo
    const s = scaleFor(zoom)
    const ns = scaleFor(nz)
    const cx = (VIEW / 2 - pos.x) / s
    const cy = (VIEW / 2 - pos.y) / s
    setPos(clamp(VIEW / 2 - cx * ns, VIEW / 2 - cy * ns, nz))
    setZoom(nz)
  }

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y }
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    setPos(clamp(d.x + e.clientX - d.px, d.y + e.clientY - d.py, zoom))
  }
  const onUp = () => {
    drag.current = null
  }

  const save = () => {
    if (!img) return
    const s = scaleFor(zoom)
    const canvas = document.createElement('canvas')
    canvas.width = OUT
    canvas.height = OUT
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, -pos.x / s, -pos.y / s, VIEW / s, VIEW / s, 0, 0, OUT, OUT)
    canvas.toBlob((b) => b && onSave(b), 'image/jpeg', 0.88)
  }

  const s = scaleFor(zoom)
  return (
    <Modal
      open
      onClose={onCancel}
      title="Encuadrar foto"
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button disabled={!img} onClick={save}>
            Guardar foto
          </Button>
        </>
      }
    >
      {error ? (
        <p className="text-sm text-rose-600">No se pudo leer la imagen. Probá con un JPG o PNG.</p>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <p className="text-sm text-slate-500">Arrastrá la foto para moverla y usá la barra para acercar.</p>
          <div
            className="theme-fixed relative cursor-grab touch-none select-none overflow-hidden rounded-xl bg-slate-900 active:cursor-grabbing"
            style={{ width: VIEW, height: VIEW }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onWheel={(e) => changeZoom(zoom - e.deltaY * 0.002)}
          >
            {img && (
              <img
                src={src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute left-0 top-0 max-w-none"
                style={{ width: img.naturalWidth * s, height: img.naturalHeight * s, transform: `translate(${pos.x}px, ${pos.y}px)` }}
              />
            )}
            {/* máscara: oscurece lo que queda fuera del círculo */}
            <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(15,23,42,0.6)] ring-2 ring-white/80" />
          </div>
          <div className="flex w-full max-w-[260px] items-center gap-3">
            <span className="text-xs text-slate-400">−</span>
            <input
              type="range"
              min={1}
              max={4}
              step={0.01}
              value={zoom}
              onChange={(e) => changeZoom(Number(e.target.value))}
              className="flex-1 accent-[#0f2a4a]"
              aria-label="Zoom"
            />
            <span className="text-xs text-slate-400">+</span>
          </div>
        </div>
      )}
    </Modal>
  )
}
