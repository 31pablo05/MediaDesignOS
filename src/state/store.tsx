import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '../data/api'
import { STAGE_LABEL, stageLabel } from '../lib/labels'
import { TABLES, type Message, type MessageReply, type CalEvent, type Client, type DB, type Deal, type Idea, type Member, type OutputStatus, type Payment, type Project, type Stage, type TableName, type Tables, type Task, type TaskFile, type TaskLink, type ClientReview, type TimeEntry } from '../lib/types'
import Login from '../pages/Login'
import { LogoMark } from '../components/ui'
import { prepareFile } from '../lib/media'
import { chatBuzzWait, NUDGE_AFTER_HOURS, nudgeState, randomBuzzPhrase } from '../lib/nudge'
import { missingRecurring } from '../lib/recurring'
import { entryMinutes, formatMinutes, runningEntry } from '../lib/time'

type Toast = { id: number; message: string; tone: 'ok' | 'error' }

export type TaskDraft = Partial<Task>

interface Ctx {
  mode: 'demo' | 'supabase'
  userId: string
  me: Member
  members: Member[]
  online: string[]
  workspaceId: string
  db: DB
  member: (id: string | null | undefined) => Member | undefined
  clientName: (id: string | null | undefined) => string
  // UI
  openTaskId: string | null
  openTask: (id: string | null) => void
  taskDraft: TaskDraft | null
  newTask: (defaults?: TaskDraft) => void
  closeTaskForm: () => void
  paletteOpen: boolean
  setPaletteOpen: (v: boolean) => void
  toast: (message: string, tone?: 'ok' | 'error') => void
  toasts: Toast[]
  signOut: () => Promise<void>
  /** Momento de la visita anterior (para resaltar lo nuevo) */
  lastSeen: string
  chatSeen: string
  markChatSeen: () => void
  refreshMembers: () => Promise<void>
  resetDemo: () => Promise<void>
  actions: ReturnType<typeof buildActions>
}

export const WIP_LIMIT = 3

const AppContext = createContext<Ctx | null>(null)

export function useApp(): Ctx {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp fuera de AppProvider')
  return ctx
}

/** Traduce los errores más comunes de red / Supabase a algo entendible. */
export function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  if (/fetch|network|Failed to fetch/i.test(msg)) return 'sin conexión, revisá internet y probá de nuevo'
  if (/row-level security|permission denied/i.test(msg)) return 'no tenés permiso (¿tu usuario está en el workspace?)'
  return msg
}

const emptyDB = (): DB => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as DB

export function AppProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    api.getUserId().then(setUserId)
    return api.onAuthChange(setUserId)
  }, [])

  if (userId === undefined) return <Splash text="Cargando…" />
  if (userId === null) return <Login />
  return (
    <Workspace key={userId} userId={userId}>
      {children}
    </Workspace>
  )
}

function Workspace({ userId, children }: { userId: string; children: ReactNode }) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [db, setDb] = useState<DB>(emptyDB)
  const [error, setError] = useState<string | null>(null)
  const [online, setOnline] = useState<string[]>([])
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [taskDraft, setTaskDraft] = useState<TaskDraft | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [lastSeen] = useState(() => {
    const key = `mdos-lastseen-${userId}`
    let prev = new Date(Date.now() - 86_400_000).toISOString()
    try {
      prev = localStorage.getItem(key) ?? prev
      localStorage.setItem(key, new Date().toISOString())
    } catch {
      /* ignore */
    }
    return prev
  })
  const [chatSeen, setChatSeen] = useState(() => {
    try {
      return localStorage.getItem(`mdos-chatseen-${userId}`) ?? '1970-01-01T00:00:00Z'
    } catch {
      return '1970-01-01T00:00:00Z'
    }
  })
  const toastId = useRef(0)

  const toast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    const id = ++toastId.current
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800)
  }, [])

  // Carga inicial
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const w = await api.loadWorkspace(userId)
        const all = await api.loadAll(w.workspaceId)
        if (!alive) return
        setMembers(w.members)
        setWorkspaceId(w.workspaceId)
        setDb(all)
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'No se pudo cargar el workspace')
      }
    })()
    return () => {
      alive = false
    }
  }, [userId])

  // Tiempo real: cuando el otro cambia algo, se recarga esa tabla
  useEffect(() => {
    if (!workspaceId) return
    const timers = new Map<string, ReturnType<typeof setTimeout>>()
    const off = api.subscribe(workspaceId, (table) => {
      clearTimeout(timers.get(table))
      timers.set(
        table,
        setTimeout(async () => {
          try {
            if (table === '*') setDb(await api.loadAll(workspaceId))
            else {
              const rows = await api.loadTable(table, workspaceId)
              setDb((d) => ({ ...d, [table]: rows }))
            }
          } catch {
            /* se reintenta en el próximo cambio */
          }
        }, 200),
      )
    })
    // Al volver a la app después de un rato (compu suspendida, celu bloqueado, sin internet),
    // se recarga todo por si se perdió algún cambio en el medio
    let hiddenAt = 0
    let lastReload = Date.now()
    const reloadAll = () => {
      if (Date.now() - lastReload < 5000) return
      lastReload = Date.now()
      api.loadAll(workspaceId).then(setDb).catch(() => {})
      api.loadWorkspace(userId).then((w) => setMembers(w.members)).catch(() => {})
    }
    const onVisibility = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > 60_000) reloadAll()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('online', reloadAll)
    const offPresence = api.presence(workspaceId, userId, setOnline)
    const offProfiles = api.onProfilesChange(() => {
      api.loadWorkspace(userId).then((w) => setMembers(w.members)).catch(() => {})
    })
    return () => {
      off()
      offPresence()
      offProfiles()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('online', reloadAll)
      timers.forEach(clearTimeout)
    }
  }, [workspaceId, userId])

  // Abonos mensuales: crea solo el cobro del mes siguiente (una semana antes de que venza)
  const recurringTried = useRef(new Set<string>())
  useEffect(() => {
    if (!workspaceId) return
    const todo = missingRecurring(db.payments).filter((p) => !recurringTried.current.has(`${p.series_id}-${p.period}`))
    if (todo.length === 0) return
    todo.forEach((p) => recurringTried.current.add(`${p.series_id}-${p.period}`))
    ;(async () => {
      for (const p of todo) {
        // Si el otro ya lo creó, la base lo rechaza (un cobro por mes de cada abono) y se sigue
        await api.insert('payments', p, workspaceId).catch(() => {})
      }
      const rows = await api.loadTable('payments', workspaceId).catch(() => null)
      if (rows) setDb((d) => ({ ...d, payments: rows }))
    })()
  }, [workspaceId, db.payments])

  // Atajo global Ctrl/Cmd + K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const ctx = useMemo<Ctx | null>(() => {
    if (!workspaceId) return null
    const me = members.find((m) => m.id === userId) ?? { id: userId, name: 'Yo', role: 'member' as const }
    const member = (id: string | null | undefined) => members.find((m) => m.id === id)
    const clientName = (id: string | null | undefined) => db.clients.find((c) => c.id === id)?.name ?? ''

    const store = {
      async insert<T extends TableName>(table: T, row: Partial<Tables[T]>): Promise<Tables[T]> {
        try {
          const created = await api.insert(table, row, workspaceId)
          setDb((d) => ({ ...d, [table]: [...(d[table] as { id: string }[]).filter((r) => r.id !== created.id), created] }))
          // Avisos con la app cerrada: la función "avisos" decide a quién le llega
          if (table === 'notifications') api.sendPush({ notification_ids: [created.id] })
          if (table === 'messages') api.sendPush({ message_id: created.id })
          return created
        } catch (e) {
          toast(`No se pudo guardar: ${errorText(e)}`, 'error')
          throw e
        }
      },
      async update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) {
        setDb((d) => ({ ...d, [table]: (d[table] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
        try {
          await api.update(table, id, patch)
        } catch (e) {
          toast(`No se pudo guardar: ${errorText(e)}`, 'error')
          const rows = await api.loadTable(table, workspaceId)
          setDb((d) => ({ ...d, [table]: rows }))
        }
      },
      async remove(table: TableName, id: string) {
        setDb((d) => ({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) }))
        try {
          await api.remove(table, id)
        } catch (e) {
          toast(`No se pudo eliminar: ${errorText(e)}`, 'error')
          const rows = await api.loadTable(table, workspaceId)
          setDb((d) => ({ ...d, [table]: rows }))
          throw e
        }
      },
    }

    return {
      mode: api.mode,
      userId,
      me,
      members,
      online,
      workspaceId,
      db,
      member,
      clientName,
      openTaskId,
      openTask: setOpenTaskId,
      taskDraft,
      newTask: (defaults = {}) => setTaskDraft(defaults),
      closeTaskForm: () => setTaskDraft(null),
      paletteOpen,
      setPaletteOpen,
      toast,
      toasts,
      signOut: () => api.signOut(),
      lastSeen,
      chatSeen,
      markChatSeen: () => {
        const now = new Date().toISOString()
        setChatSeen(now)
        try {
          localStorage.setItem(`mdos-chatseen-${userId}`, now)
        } catch {
          /* ignore */
        }
      },
      refreshMembers: async () => {
        const w = await api.loadWorkspace(userId)
        setMembers(w.members)
      },
      resetDemo: async () => {
        api.resetDemo?.()
        setDb(await api.loadAll(workspaceId))
        toast('Datos de ejemplo reiniciados')
      },
      actions: buildActions({ db, me, members, store, toast, workspaceId }),
    }
  }, [workspaceId, members, userId, db, online, openTaskId, taskDraft, paletteOpen, toasts, toast, lastSeen, chatSeen])

  if (error) return <Splash text={error} error />
  if (!ctx) return <Splash text="Cargando MediaDesign OS…" />
  return <AppContext.Provider value={ctx}>{children}</AppContext.Provider>
}

// =====================================================================
// ACCIONES — acá vive la lógica del flujo de trabajo
// =====================================================================

interface ActionDeps {
  db: DB
  me: Member
  members: Member[]
  store: {
    insert<T extends TableName>(table: T, row: Partial<Tables[T]>): Promise<Tables[T]>
    update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>): Promise<void>
    remove(table: TableName, id: string): Promise<void>
  }
  toast: (m: string, tone?: 'ok' | 'error') => void
  workspaceId: string
}

/** Avance de una subida de piezas, para mostrar en pantalla. */
export interface UploadProgress {
  index: number
  total: number
  name: string
  pct: number
}

function buildActions({ db, me, members, store, toast, workspaceId }: ActionDeps) {
  const log = (entity_type: string, entity_id: string, action: string, title: string) =>
    store.insert('activity_log', { user_id: me.id, entity_type, entity_id, action, metadata: { title } }).catch(() => {})

  const notify = (userId: string | null | undefined, type: string, entityId: string, message: string) => {
    if (!userId || userId === me.id) return
    store.insert('notifications', { user_id: userId, type, entity_type: 'task', entity_id: entityId, message, read_at: null }).catch(() => {})
  }

  /** Con dos integrantes, el revisor por defecto es "el otro". */
  const otherMember = (id: string | null | undefined) => {
    const others = members.filter((m) => m.id !== id)
    return others.length === 1 ? others[0].id : null
  }

  const canReview = (task: Task) => task.reviewer_id === me.id || me.role === 'admin'

  /** Cantidad de tareas "En trabajo" de una persona (sin contar la tarea que se está moviendo). */
  const inProgress = (userId: string, exceptId?: string) =>
    db.tasks.filter((t) => t.assignee_id === userId && t.stage === 'en_trabajo' && t.id !== exceptId).length

  const actions = {
    canReview,
    inProgress,

    /** Tomar una tarea libre: me la asigno y, si tengo lugar, la empiezo. */
    async takeTask(task: Task): Promise<void> {
      if (task.assignee_id && task.assignee_id !== me.id) return actions.requestTask(task)
      const room = inProgress(me.id, task.id) < WIP_LIMIT
      const startNow = room && task.stage === 'pendiente'
      await store.update('tasks', task.id, { assignee_id: me.id, requested_by: null, ...(startNow ? { stage: 'en_trabajo' as const } : {}), updated_by: me.id })
      log('task', task.id, 'tomó', task.title)
      toast(startNow ? `Tomaste "${task.title}" — está en trabajo` : room ? `Tomaste "${task.title}"` : `Tomaste "${task.title}". Queda en tus pendientes: ya tenés ${WIP_LIMIT} en trabajo`)
    },

    /** Pedirle al otro una tarea que tiene asignada. */
    async requestTask(task: Task): Promise<void> {
      if (!task.assignee_id) return actions.takeTask(task)
      if (task.requested_by) {
        toast('Esa tarea ya tiene un pedido pendiente', 'error')
        return
      }
      await store.update('tasks', task.id, { requested_by: me.id })
      notify(task.assignee_id, 'take_request', task.id, `${me.name} quiere tomar "${task.title}" para ayudarte`)
      log('task', task.id, 'pidió tomar', task.title)
      toast(`Le pediste "${task.title}" a ${members.find((m) => m.id === task.assignee_id)?.name ?? 'tu socio/a'}`)
    },

    /** El dueño de la tarea acepta o rechaza el pedido. */
    async respondRequest(task: Task, accept: boolean) {
      const requester = task.requested_by
      if (!requester) return
      if (accept) {
        await store.update('tasks', task.id, { assignee_id: requester, requested_by: null, updated_by: me.id })
        notify(requester, 'take_accepted', task.id, `${me.name} te pasó "${task.title}"`)
        log('task', task.id, 'pasó la tarea', task.title)
        toast('Tarea pasada')
      } else {
        await store.update('tasks', task.id, { requested_by: null })
        notify(requester, 'take_rejected', task.id, `${me.name} prefiere quedarse con "${task.title}"`)
        toast('Pedido rechazado')
      }
    },

    /** Cancelar mi pedido. */
    async cancelRequest(task: Task) {
      await store.update('tasks', task.id, { requested_by: null })
    },

    /** Devolver una tarea al tablero para que la tome cualquiera. */
    async releaseTask(task: Task) {
      await store.update('tasks', task.id, { assignee_id: null, requested_by: null, stage: task.stage === 'en_trabajo' ? 'pendiente' : task.stage, updated_by: me.id })
      log('task', task.id, 'liberó', task.title)
      toast(`"${task.title}" quedó libre para tomar`)
    },

    // ---------- Canal del equipo ----------
    async sendMessage(body: string, taskId: string | null, replyTo?: MessageReply | null) {
      // Texto sin respuesta: no manda las columnas nuevas, así funciona aunque falte el SQL v0.7
      if (!replyTo) return void (await store.insert('messages', { author_id: me.id, body, task_id: taskId, pinned: false }))
      await store.insert('messages', { author_id: me.id, body, task_id: taskId, pinned: false, kind: 'text', attachment: { reply_to: replyTo } })
    },
    async sendSticker(sticker: string, taskId: string | null, replyTo?: MessageReply | null) {
      await store.insert('messages', { author_id: me.id, body: '', task_id: taskId, pinned: false, kind: 'sticker', attachment: { sticker, reply_to: replyTo ?? null } })
    },
    /** Zumbido en el Canal: sacude la pantalla de la otra persona (con un minuto de espera entre uno y otro). */
    async sendBuzz(text: string, taskId: string | null): Promise<boolean> {
      const wait = chatBuzzWait(db.messages, me.id)
      if (wait > 0) {
        toast(`Esperá ${wait} s para volver a zumbar`, 'error')
        return false
      }
      await store.insert('messages', { author_id: me.id, body: text.trim() || randomBuzzPhrase(), task_id: taskId, pinned: false, kind: 'buzz', attachment: null })
      return true
    },
    /** Foto o video al Canal: se achica, se le hace miniatura y se sube a la carpeta privada. */
    async sendMedia(file: File, caption: string, taskId: string | null, onProgress?: (pct: number) => void, replyTo?: MessageReply | null): Promise<void> {
      const piece = await prepareFile(file)
      const id = crypto.randomUUID()
      const folder = `${workspaceId}/canal`
      const path = `${folder}/${id}.${piece.ext}`
      const thumbPath = piece.thumb ? `${folder}/${id}-mini.jpg` : null
      if (piece.thumb && thumbPath) await api.uploadPiece(thumbPath, piece.thumb, 'image/jpeg')
      await api.uploadPiece(path, piece.file, piece.mime, onProgress)
      await store.insert('messages', {
        author_id: me.id,
        body: caption,
        task_id: taskId,
        pinned: false,
        kind: piece.kind,
        attachment: { path, thumb_path: thumbPath, mime: piece.mime, size: piece.file.size, width: piece.width, height: piece.height, duration: piece.duration, name: piece.name, reply_to: replyTo ?? null },
      })
    },
    /** Nota de voz grabada desde la app. */
    async sendAudio(blob: Blob, mime: string, duration: number, taskId: string | null, onProgress?: (pct: number) => void, replyTo?: MessageReply | null): Promise<void> {
      const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm'
      const path = `${workspaceId}/canal/${crypto.randomUUID()}.${ext}`
      await api.uploadPiece(path, blob, mime.split(';')[0], onProgress)
      await store.insert('messages', {
        author_id: me.id,
        body: '',
        task_id: taskId,
        pinned: false,
        kind: 'audio',
        attachment: { path, mime: mime.split(';')[0], size: blob.size, duration, reply_to: replyTo ?? null },
      })
    },
    togglePin: (m: Message) => store.update('messages', m.id, { pinned: !m.pinned }),
    async deleteMessage(m: Message) {
      const paths = [m.attachment?.path, m.attachment?.thumb_path].filter(Boolean) as string[]
      if (paths.length) await api.removePieces(paths).catch(() => {})
      await store.remove('messages', m.id)
    },

    // ---------- Perfil ----------
    async updateAvatar(file: Blob) {
      const url = await api.uploadAvatar(me.id, file)
      await api.updateProfile(me.id, { avatar_url: url })
    },
    async removeAvatar() {
      await api.updateProfile(me.id, { avatar_url: null })
    },
    isException: (task: Task) => task.reviewer_id !== me.id,

    async createTask(input: Partial<Task>) {
      const area = input.area ?? (input.client_id ? 'client_work' : 'internal')
      const task = await store.insert('tasks', {
        client_id: null, project_id: null, deal_id: null,
        type: 'otro', priority: 'media', requires_review: true,
        stage: 'pendiente', output_status: 'sin_programar', blocked: false,
        due_date: null, scheduled_at: null, current_version: 1,
        assignee_id: null, reviewer_id: null,
        ...input,
        area,
        created_by: me.id,
        updated_by: me.id,
      })
      log('task', task.id, 'creó', task.title)
      if (task.assignee_id && task.assignee_id !== me.id) {
        notify(task.assignee_id, 'assigned', task.id, `${me.name} te asignó "${task.title}"`)
      }
      return task
    },

    async updateTask(task: Task, patch: Partial<Task>) {
      await store.update('tasks', task.id, { ...patch, updated_by: me.id })
      if (patch.assignee_id && patch.assignee_id !== task.assignee_id) {
        notify(patch.assignee_id, 'assigned', task.id, `${me.name} te asignó "${task.title}"`)
      }
    },

    /**
     * Sube imágenes y videos a una tarea. Las imágenes grandes se achican antes de subir,
     * y a cada pieza se le genera una miniatura liviana para no gastar datos.
     */
    async addPieces(task: Task, files: File[], onProgress?: (p: UploadProgress) => void): Promise<number> {
      const existing = db.task_files.filter((f) => f.task_id === task.id && f.version === task.current_version).length
      let done = 0
      for (const [i, file] of files.entries()) {
        const step = (pct: number) => onProgress?.({ index: i, total: files.length, name: file.name, pct })
        try {
          step(0)
          const piece = await prepareFile(file)
          const id = crypto.randomUUID()
          const folder = `${workspaceId}/${task.id}`
          const path = `${folder}/${id}.${piece.ext}`
          const thumbPath = piece.thumb ? `${folder}/${id}-mini.jpg` : null
          if (piece.thumb && thumbPath) await api.uploadPiece(thumbPath, piece.thumb, 'image/jpeg')
          await api.uploadPiece(path, piece.file, piece.mime, step)
          await store.insert('task_files', {
            task_id: task.id,
            kind: piece.kind,
            path,
            thumb_path: thumbPath,
            name: piece.name,
            mime: piece.mime,
            size: piece.file.size + (piece.thumb?.size ?? 0),
            width: piece.width,
            height: piece.height,
            duration: piece.duration,
            version: task.current_version,
            position: existing + i,
            created_by: me.id,
          })
          done++
        } catch (e) {
          toast(`No se pudo subir "${file.name}": ${errorText(e)}`, 'error')
        }
      }
      if (done > 0) {
        log('task', task.id, done === 1 ? 'subió una pieza a' : `subió ${done} piezas a`, task.title)
        toast(done === 1 ? 'Pieza subida' : `${done} piezas subidas`)
      }
      return done
    },

    /** Borra piezas: primero los archivos y después el registro. */
    async removePieces(files: TaskFile[]): Promise<void> {
      if (files.length === 0) return
      const paths = files.flatMap((f) => [f.path, f.thumb_path]).filter(Boolean) as string[]
      try {
        await api.removePieces(paths)
      } catch (e) {
        toast(`No se pudieron borrar los archivos: ${errorText(e)}`, 'error')
        return
      }
      await Promise.all(files.map((f) => store.remove('task_files', f.id).catch(() => {})))
    },

    async deleteTask(task: Task) {
      const files = db.task_files.filter((f) => f.task_id === task.id)
      if (files.length) {
        await api.removePieces(files.flatMap((f) => [f.path, f.thumb_path]).filter(Boolean) as string[]).catch(() => {})
        await Promise.all(files.map((f) => store.remove('task_files', f.id).catch(() => {})))
      }
      await store.remove('tasks', task.id)
      toast('Tarea eliminada')
    },

    async moveTask(task: Task, stage: Stage) {
      if (task.stage === stage) return
      if (stage === 'revision') return actions.sendToReview(task)
      if (stage === 'aprobado') {
        if (!task.requires_review) return actions.complete(task)
        if (task.stage !== 'revision') {
          toast('Primero tiene que pasar por Revisión', 'error')
          return
        }
        if (!canReview(task)) {
          toast('Solo quien revisa puede aprobar', 'error')
          return
        }
        if (task.reviewer_id !== me.id) {
          toast('Abrí la tarea para aprobarla como excepción', 'error')
          return
        }
        return actions.approve(task)
      }
      if (stage === 'en_trabajo') {
        const owner = task.assignee_id ?? me.id
        if (inProgress(owner, task.id) >= WIP_LIMIT) {
          const who = owner === me.id ? 'Ya tenés' : `${members.find((m) => m.id === owner)?.name ?? 'Esa persona'} ya tiene`
          toast(`${who} ${WIP_LIMIT} tareas en trabajo. Terminá o enviá una a revisión primero.`, 'error')
          return
        }
        await store.update('tasks', task.id, { stage, assignee_id: owner, updated_by: me.id })
        log('task', task.id, task.assignee_id ? 'empezó a trabajar en' : 'tomó y empezó', task.title)
        return
      }
      await store.update('tasks', task.id, { stage, updated_by: me.id })
      log('task', task.id, `movió a ${STAGE_LABEL[stage]}`, task.title)
    },

    async complete(task: Task) {
      await store.update('tasks', task.id, { stage: 'aprobado', updated_by: me.id })
      log('task', task.id, 'completó', task.title)
      toast(`"${task.title}" completada`)
    },

    async sendToReview(task: Task) {
      if (!task.requires_review) return actions.complete(task)
      const author = task.assignee_id ?? me.id
      const reviewer = task.reviewer_id && task.reviewer_id !== author ? task.reviewer_id : otherMember(author)
      if (!reviewer) {
        toast('Elegí quién revisa antes de enviar', 'error')
        return
      }
      await store.update('tasks', task.id, { stage: 'revision', reviewer_id: reviewer, updated_by: me.id })
      notify(reviewer, 'review_requested', task.id, `${me.name} te envió "${task.title}" (v${task.current_version}) a revisión`)
      log('task', task.id, 'envió a revisión', task.title)
      toast(`Enviada a revisión — ${members.find((m) => m.id === reviewer)?.name ?? ''}`)
    },

    /** "Zumbido": quien entregó le recuerda a quien revisa que falta su devolución (pasadas 24 hs). */
    async nudgeReview(task: Task) {
      if (task.stage !== 'revision' || !task.reviewer_id || task.reviewer_id === me.id) return
      const state = nudgeState(task, db)
      if (!state?.ready) {
        toast(`Podés zumbar en ${state?.hoursLeft ?? NUDGE_AFTER_HOURS} hs`, 'error')
        return
      }
      const days = state.waitingHours >= 48 ? `${Math.floor(state.waitingHours / 24)} días` : `${state.waitingHours} hs`
      notify(task.reviewer_id, 'nudge', task.id, `🔔 ¡Bzzz! ${me.name} te recuerda que todavía no le diste tu devolución de "${task.title}" (espera hace ${days}). ¿Le das una mirada así avanza?`)
      log('task', task.id, 'zumbó', task.title)
      toast(`Zumbido enviado a ${members.find((m) => m.id === task.reviewer_id)?.name ?? 'quien revisa'} 🔔`)
    },

    async approve(task: Task, exceptionReason?: string) {
      const exception = task.reviewer_id !== me.id
      if (exception && me.role !== 'admin') {
        toast('Solo un admin puede aprobar en lugar del revisor', 'error')
        return
      }
      await store.insert('task_reviews', {
        task_id: task.id, version: task.current_version, reviewer_id: me.id,
        decision: 'aprobado', comment: exceptionReason ?? null, is_exception: exception,
      })
      await store.update('tasks', task.id, { stage: 'aprobado', updated_by: me.id })
      notify(task.assignee_id, 'approved', task.id, `${me.name} aprobó "${task.title}"`)
      if (task.created_by !== task.assignee_id) notify(task.created_by, 'approved', task.id, `${me.name} aprobó "${task.title}"`)
      log('task', task.id, exception ? 'aprobó (excepción)' : 'aprobó', task.title)
      toast(`"${task.title}" aprobada`)
    },

    async requestChanges(task: Task, comment: string) {
      if (!canReview(task)) {
        toast('Solo quien revisa puede pedir cambios', 'error')
        return
      }
      await store.insert('task_reviews', {
        task_id: task.id, version: task.current_version, reviewer_id: me.id,
        decision: 'cambios_solicitados', comment, is_exception: task.reviewer_id !== me.id,
      })
      await store.update('tasks', task.id, { stage: 'en_trabajo', current_version: task.current_version + 1, updated_by: me.id })
      notify(task.assignee_id, 'changes_requested', task.id, `${me.name} pidió cambios en "${task.title}"`)
      log('task', task.id, 'solicitó cambios en', task.title)
      toast('Cambios solicitados')
    },

    async setBlocked(task: Task, blocked: boolean, reason?: string) {
      await store.update('tasks', task.id, { blocked, blocked_reason: blocked ? reason ?? null : null, updated_by: me.id })
      log('task', task.id, blocked ? 'bloqueó' : 'desbloqueó', task.title)
    },

    async setOutput(task: Task, output_status: OutputStatus, scheduled_at: string | null) {
      await store.update('tasks', task.id, { output_status, scheduled_at, updated_by: me.id })
    },

    async addComment(task: Task, message: string) {
      await store.insert('comments', { task_id: task.id, author_id: me.id, message })
      const people = new Set([task.assignee_id, task.reviewer_id, task.created_by])
      people.forEach((p) => notify(p, 'comment', task.id, `${me.name} comentó en "${task.title}"`))
    },

    addLink: (task: Task, link: Pick<TaskLink, 'type' | 'label' | 'url'>) =>
      store.insert('task_links', { task_id: task.id, ...link }),
    removeLink: (id: string) => store.remove('task_links', id),

    // ---------- Clientes y proyectos ----------
    async createClient(input: Partial<Client>) {
      const c = await store.insert('clients', { status: 'activo', links: [], ...input })
      log('client', c.id, 'agregó el cliente', c.name)
      toast(`Cliente "${c.name}" creado`)
      return c
    },
    updateClient: (id: string, patch: Partial<Client>) => store.update('clients', id, patch),
    createProject: (input: Partial<Project>) => store.insert('projects', { status: 'activo', ...input }),
    updateProject: (id: string, patch: Partial<Project>) => store.update('projects', id, patch),

    /** Solo se puede borrar un cliente sin tareas ni cobros; si tiene historial, se marca Finalizado. */
    async deleteClient(client: Client): Promise<boolean> {
      const tasks = db.tasks.filter((t) => t.client_id === client.id).length
      const payments = db.payments.filter((p) => p.client_id === client.id).length
      if (tasks || payments) {
        toast(`"${client.name}" tiene ${tasks} tarea(s) y ${payments} cobro(s). Marcalo como Finalizado para conservar el historial.`, 'error')
        return false
      }
      await store.remove('clients', client.id)
      toast(`Cliente "${client.name}" eliminado`)
      return true
    },
    async deleteProject(project: Project) {
      await store.remove('projects', project.id)
      toast('Proyecto eliminado (sus tareas siguen en el cliente)')
    },
    async deleteDeal(deal: Deal) {
      await store.remove('deals', deal.id)
      toast('Oportunidad eliminada')
    },

    // ---------- Ventas ----------
    async createDeal(input: Partial<Deal>) {
      const d = await store.insert('deals', { status: 'nuevo_contacto', owner_id: me.id, ...input })
      log('deal', d.id, 'creó la oportunidad', d.name)
      return d
    },
    updateDeal: (id: string, patch: Partial<Deal>) => store.update('deals', id, patch),

    /** Venta ganada: crea cliente + proyecto y pasa las tareas previas al cliente nuevo. */
    async winDeal(deal: Deal, projectName: string) {
      const client = await store.insert('clients', { name: deal.company || deal.name, status: 'activo', service: deal.service ?? null, links: [] })
      await store.insert('projects', { client_id: client.id, name: projectName || 'Proyecto inicial', status: 'activo' })
      const related = db.tasks.filter((t) => t.deal_id === deal.id)
      await Promise.all(related.map((t) => store.update('tasks', t.id, { client_id: client.id })))
      await store.update('deals', deal.id, { status: 'ganada', client_id: client.id })
      log('deal', deal.id, 'ganó la venta', deal.name)
      toast(`¡Venta ganada! Cliente "${client.name}" creado${related.length ? ` y ${related.length} tarea(s) vinculadas` : ''}`)
    },

    // ---------- Calendario ----------
    createEvent: (input: Partial<CalEvent>) => store.insert('events', input),
    updateEvent: (id: string, patch: Partial<CalEvent>) => store.update('events', id, patch),
    deleteEvent: (id: string) => store.remove('events', id),

    // ---------- Cobros ----------
    createPayment: (input: Partial<Payment>) =>
      store.insert('payments', {
        status: 'pending',
        ...input,
        // Abono mensual: todos los meses comparten series_id; period evita duplicados
        ...(input.recurring ? { series_id: crypto.randomUUID(), period: input.due_date?.slice(0, 7) ?? null } : {}),
      }),
    /** Deja de repetir un abono: no se crean más meses (los ya creados quedan). */
    async stopRecurring(p: Payment) {
      const rows = p.series_id ? db.payments.filter((x) => x.series_id === p.series_id) : [p]
      await Promise.all(rows.filter((x) => x.recurring).map((x) => store.update('payments', x.id, { recurring: false })))
      toast('Listo: ese abono ya no se repite')
    },
    /** Convierte un cobro existente en abono mensual (o lo vuelve a activar). */
    async startRecurring(p: Payment) {
      const seriesId = p.series_id ?? p.id
      const latest = db.payments.filter((x) => x.series_id === seriesId).sort((a, b) => (a.period ?? '').localeCompare(b.period ?? '')).pop() ?? p
      await store.update('payments', latest.id, { recurring: true, series_id: seriesId, period: latest.period ?? latest.due_date?.slice(0, 7) ?? null })
      toast('Abono mensual activado: el del mes que viene se crea solo')
    },
    async markPaid(p: Payment) {
      const d = new Date()
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      await store.update('payments', p.id, { status: 'paid', paid_at: iso })
      toast('Cobro registrado')
    },
    /** Deshace "Marcar cobrado": vuelve el cobro a pendiente y limpia la fecha de cobro. */
    async markPending(p: Payment) {
      await store.update('payments', p.id, { status: 'pending', paid_at: null })
      toast('Cobro vuelto a pendiente')
    },
    async updatePayment(id: string, patch: Partial<Payment>) {
      await store.update('payments', id, patch)
      toast('Cobro actualizado')
    },
    deletePayment: (id: string) => store.remove('payments', id),

    // ---------- Tiempo por tarea ----------
    /** Prende el reloj en una tarea (si había otro corriendo, lo para). */
    async startTimer(task: Task) {
      const running = runningEntry(db, me.id)
      if (running?.task_id === task.id) return
      if (running) await actions.stopTimer(running, true)
      await store.insert('time_entries', { task_id: task.id, user_id: me.id, started_at: new Date().toISOString(), ended_at: null, minutes: null })
      toast(`Reloj prendido en "${task.title}"`)
    },
    /** Para el reloj. Si quedó prendido muchas horas, pregunta cuánto se trabajó de verdad. */
    async stopTimer(entry: TimeEntry, quiet = false) {
      let minutes = entryMinutes(entry)
      if (minutes > 8 * 60 && !quiet) {
        const answer = prompt(`El reloj estuvo prendido ${formatMinutes(minutes)}. ¿Cuántos minutos le dedicaste de verdad?`, String(minutes))
        if (answer === null) return
        const n = Number(answer.replace(',', '.'))
        if (Number.isFinite(n) && n >= 0) minutes = Math.round(n)
      }
      await store.update('time_entries', entry.id, { ended_at: new Date().toISOString(), minutes })
      if (!quiet) toast(`Anotado: ${formatMinutes(minutes)}`)
    },
    /** Carga a mano: "le dediqué 2 h el martes". */
    async addTime(task: Task, minutes: number, day: string, note?: string) {
      const [y, m, d] = day.split('-').map(Number)
      const at = new Date(y, m - 1, d, 12).toISOString()
      await store.insert('time_entries', { task_id: task.id, user_id: me.id, started_at: at, ended_at: at, minutes: Math.round(minutes), note: note?.trim() || null })
      toast(`Anotado: ${formatMinutes(minutes)}`)
    },
    deleteTimeEntry: (id: string) => store.remove('time_entries', id),

    // ---------- Aprobación del cliente ----------
    /** Crea el link secreto para que el cliente apruebe la versión actual (vence en 14 días). */
    async createClientLink(task: Task): Promise<ClientReview> {
      const bytes = crypto.getRandomValues(new Uint8Array(24))
      const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      const review = await store.insert('client_reviews', {
        task_id: task.id,
        version: task.current_version,
        token,
        expires_at: new Date(Date.now() + 14 * 864e5).toISOString(),
        status: 'pendiente',
        comment: null,
        client_name: null,
        responded_at: null,
        created_by: me.id,
      })
      log('task', task.id, 'generó el link para el cliente de', task.title)
      return review
    },
    /** Anula un link: deja de funcionar enseguida. */
    async revokeClientLink(r: ClientReview) {
      await store.update('client_reviews', r.id, { expires_at: new Date().toISOString() })
      toast('Link anulado')
    },

    // ---------- Ideas ----------
    createIdea: (input: Partial<Idea>) => store.insert('ideas', { created_by: me.id, converted_task_id: null, ...input }),
    updateIdea: (id: string, patch: Partial<Idea>) => store.update('ideas', id, patch),
    deleteIdea: (id: string) => store.remove('ideas', id),
    async convertIdea(idea: Idea, taskInput: Partial<Task>) {
      const task = await actions.createTask(taskInput)
      await store.update('ideas', idea.id, { converted_task_id: task.id })
      toast('Idea convertida en tarea')
      return task
    },

    // ---------- Notificaciones ----------
    markRead: (id: string) => store.update('notifications', id, { read_at: new Date().toISOString() }),
    async markAllRead() {
      const now = new Date().toISOString()
      const mine = db.notifications.filter((n) => n.user_id === me.id && !n.read_at)
      await Promise.all(mine.map((n) => store.update('notifications', n.id, { read_at: now })))
    },

    stageText: stageLabel,
  }
  return actions
}

function Splash({ text, error }: { text: string; error?: boolean }) {
  return (
    <div className="theme-fixed grid min-h-dvh place-items-center bg-[#0b1626] p-6 text-center">
      <div>
        <div className="mx-auto mb-5 w-fit"><LogoMark size={44} /></div>
        <p className={error ? 'max-w-md text-rose-300' : 'text-slate-300'}>{text}</p>
        {error && (
          <button onClick={() => api.signOut()} className="mt-5 rounded-lg bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20">
            Cerrar sesión
          </button>
        )}
      </div>
    </div>
  )
}
