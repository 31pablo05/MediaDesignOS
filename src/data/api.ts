import { supabase, SUPABASE_KEY, SUPABASE_URL } from '../lib/supabase'
import { TABLES, type DB, type Member, type TableName, type Tables } from '../lib/types'
import { buildDemoDB, DEMO_MEMBERS, DEMO_WORKSPACE } from './demoSeed'

export interface Workspace {
  workspaceId: string
  members: Member[]
}

export interface Api {
  mode: 'demo' | 'supabase'
  getUserId(): Promise<string | null>
  signIn(email: string, password: string): Promise<void>
  signInDemo(userId: string): void
  signOut(): Promise<void>
  updatePassword(password: string): Promise<void>
  onAuthChange(cb: (userId: string | null) => void): () => void
  loadWorkspace(userId: string): Promise<Workspace>
  loadAll(workspaceId: string): Promise<DB>
  loadTable<T extends TableName>(table: T, workspaceId: string): Promise<Tables[T][]>
  insert<T extends TableName>(table: T, row: Partial<Tables[T]>, workspaceId: string): Promise<Tables[T]>
  update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>): Promise<void>
  remove(table: TableName, id: string): Promise<void>
  subscribe(workspaceId: string, onChange: (table: TableName | '*') => void): () => void
  presence(workspaceId: string, userId: string, onChange: (online: string[]) => void): () => void
  onProfilesChange(cb: () => void): () => void
  uploadAvatar(userId: string, file: Blob): Promise<string>
  updateProfile(userId: string, patch: { name?: string; avatar_url?: string | null }): Promise<void>
  /** Sube una pieza (imagen o video) a la carpeta privada, informando el avance 0–100. */
  uploadPiece(path: string, file: Blob, contentType: string, onProgress?: (pct: number) => void): Promise<void>
  /** Enlaces temporales para ver las piezas (duran 1 hora). */
  pieceUrls(paths: string[]): Promise<Record<string, string>>
  /** Enlace temporal que fuerza la descarga con el nombre indicado. */
  pieceDownloadUrl(path: string, name: string): Promise<string>
  removePieces(paths: string[]): Promise<void>
  /** Pregunta al asistente (función "asistente" en Supabase). Devuelve el texto de la respuesta. */
  askAssistant(payload: AssistantRequest): Promise<string>
  /** Resumen del día ya generado (si existe) */
  loadBriefing(userId: string, day: string): Promise<string | null>
  resetDemo?(): void
  // ---------- Avisos con la app cerrada (Web Push) ----------
  /** Clave pública para suscribirse (la da la función "avisos"). */
  pushPublicKey(): Promise<string>
  savePushSubscription(workspaceId: string, userId: string, sub: PushSub): Promise<void>
  removePushSubscription(endpoint: string): Promise<void>
  /** Pide a la función "avisos" que mande el push de estos avisos o de este mensaje. No espera la respuesta. */
  sendPush(payload: { notification_ids?: string[]; message_id?: string }): void
  // ---------- Aprobación del cliente (página pública, sin cuenta) ----------
  clientReviewGet(token: string): Promise<PublicReview>
  clientReviewAnswer(token: string, decision: 'aprobado' | 'cambios', comment: string, name: string): Promise<PublicReview>
}

export interface PushSub {
  endpoint: string
  p256dh: string
  auth: string
  chat: boolean
  user_agent?: string
}

/** Lo que ve el cliente en la página de aprobación. */
export interface PublicReview {
  task_title: string
  client_name: string | null
  version: number
  status: 'pendiente' | 'aprobado' | 'cambios'
  comment: string | null
  client_answer_name: string | null
  responded_at: string | null
  expires_at: string
  expired: boolean
  files: { kind: 'image' | 'video'; url: string; thumb: string | null; name: string | null; width: number | null; height: number | null }[]
}

/** Error con el código HTTP (para distinguir "link vencido" de "sin conexión"). */
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export interface AssistantRequest {
  mode: 'resumen' | 'chat' | 'canal'
  workspace_id: string
  context: string
  day?: string
  messages?: { role: 'user' | 'assistant'; content: string }[]
}

/** En modo demo las piezas viven solo en memoria (se pierden al recargar). */
const demoPieces = new Map<string, string>()

const emptyDB = (): DB => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as DB

// =====================================================================
// MODO DEMO — todo vive en el localStorage del navegador.
// Cada pestaña tiene su propio usuario (sessionStorage), así podés abrir
// una pestaña como Pablo y otra como Yamila y ver cómo se sincronizan.
// =====================================================================

const DB_KEY = 'mdos-demo-db-v2'
const USER_KEY = 'mdos-demo-user'

function readDemo(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) return { ...emptyDB(), ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  const fresh = buildDemoDB()
  writeDemo(fresh)
  return fresh
}

function writeDemo(db: DB) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    /* ignore */
  }
}

const PROFILES_KEY = 'mdos-demo-profiles'
function readDemoProfiles(): Record<string, { name?: string; avatar_url?: string | null }> {
  try {
    return JSON.parse(localStorage.getItem(PROFILES_KEY) || '{}')
  } catch {
    return {}
  }
}

const demoListeners = new Set<(id: string | null) => void>()
const localChange = new Set<(table: TableName | '*') => void>()

const demoApi: Api = {
  mode: 'demo',
  async getUserId() {
    try {
      return sessionStorage.getItem(USER_KEY)
    } catch {
      return null
    }
  },
  async signIn() {
    throw new Error('En modo demo elegí un usuario.')
  },
  signInDemo(userId) {
    try {
      sessionStorage.setItem(USER_KEY, userId)
    } catch {
      /* ignore */
    }
    demoListeners.forEach((cb) => cb(userId))
  },
  async updatePassword() {
    throw new Error('En modo demo no hay contraseñas.')
  },
  async signOut() {
    try {
      sessionStorage.removeItem(USER_KEY)
    } catch {
      /* ignore */
    }
    demoListeners.forEach((cb) => cb(null))
  },
  onAuthChange(cb) {
    demoListeners.add(cb)
    return () => demoListeners.delete(cb)
  },
  async loadWorkspace() {
    const extra = readDemoProfiles()
    return { workspaceId: DEMO_WORKSPACE, members: DEMO_MEMBERS.map((m) => ({ ...m, ...extra[m.id] })) }
  },
  async loadAll() {
    return readDemo()
  },
  async loadTable(table) {
    return readDemo()[table]
  },
  async insert(table, row, workspaceId) {
    const db = readDemo()
    const full = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      workspace_id: workspaceId,
      ...row,
    } as unknown as Tables[typeof table]
    ;(db[table] as unknown[]).push(full)
    writeDemo(db)
    localChange.forEach((cb) => cb(table))
    return full
  },
  async update(table, id, patch) {
    const db = readDemo()
    const rows = db[table] as unknown as { id: string }[]
    const i = rows.findIndex((r) => r.id === id)
    if (i >= 0) {
      const extra = table === 'tasks' ? { updated_at: new Date().toISOString() } : {}
      rows[i] = { ...rows[i], ...patch, ...extra }
    }
    writeDemo(db)
    localChange.forEach((cb) => cb(table))
  },
  async remove(table, id) {
    const db = readDemo()
    ;(db[table] as unknown as { id: string }[]) = (db[table] as unknown as { id: string }[]).filter((r) => r.id !== id)
    writeDemo(db)
    localChange.forEach((cb) => cb(table))
  },
  subscribe(_ws, onChange) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_KEY) onChange('*')
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  },
  presence(_ws, userId, onChange) {
    onChange([userId])
    return () => {}
  },
  onProfilesChange(cb) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROFILES_KEY) cb()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  },
  async uploadAvatar(_userId, file) {
    return await new Promise<string>((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(String(r.result))
      r.onerror = () => reject(new Error('No se pudo leer la imagen'))
      r.readAsDataURL(file)
    })
  },
  async uploadPiece(path, file, _type, onProgress) {
    onProgress?.(100)
    demoPieces.set(path, URL.createObjectURL(file))
  },
  async pieceUrls(paths) {
    return Object.fromEntries(paths.filter((p) => demoPieces.has(p)).map((p) => [p, demoPieces.get(p)!]))
  },
  async pieceDownloadUrl(path) {
    return demoPieces.get(path) ?? ''
  },
  async askAssistant(payload) {
    await new Promise((r) => setTimeout(r, 700))
    if (payload.mode === 'canal') {
      const d = new Date(Date.now() + 2 * 864e5)
      const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      return JSON.stringify([
        { tipo: 'evento', titulo: 'Sesión de fotos en IMS', detalle: 'Fotos del equipo médico para la web (ejemplo del modo demo)', fecha, hora: '10:00', cliente: 'IMS', cita: 'el jueves a las 10 vamos a sacar las fotos a IMS' },
        { tipo: 'idea', titulo: 'Serie de reels “detrás de escena”', detalle: 'Mostrar cómo se arma una pieza (ejemplo del modo demo)', fecha: null, hora: null, cliente: null, cita: 'estaría bueno mostrar cómo trabajamos' },
      ])
    }
    if (payload.mode === 'resumen')
      return '- **Reel Ecografía** (IMS) vence hoy y está en tu revisión: revisalo a primera hora.\n- **Ajustes web responsive** sigue bloqueada: destrabala o avisá al cliente.\n- Yamila espera tu revisión del **Formulario de contacto**.\n- Mañana publica **Historia Día del Corazón**: ya está programada.\n\n_(Modo demo: con Supabase y la clave de Claude, este resumen se arma con sus datos reales.)_'
    return 'En modo demo no hay IA conectada. Cuando la conecten en Supabase, acá te respondo con los datos reales del estudio.'
  },
  async loadBriefing() {
    return null
  },
  async removePieces(paths) {
    paths.forEach((p) => {
      const u = demoPieces.get(p)
      if (u) URL.revokeObjectURL(u)
      demoPieces.delete(p)
    })
  },
  async updateProfile(userId, patch) {
    const all = readDemoProfiles()
    all[userId] = { ...all[userId], ...patch }
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(all))
    } catch {
      /* ignore */
    }
  },
  resetDemo() {
    writeDemo(buildDemoDB())
    localChange.forEach((cb) => cb('*'))
  },
  async pushPublicKey() {
    throw new Error('En modo demo no hay avisos con la app cerrada: se activan con Supabase.')
  },
  async savePushSubscription() {},
  async removePushSubscription() {},
  sendPush() {},
  async clientReviewGet(token) {
    const db = readDemo()
    const r = db.client_reviews.find((x) => x.token === token)
    if (!r) throw new ApiError('Este link no existe o fue anulado.', 404)
    return demoPublicReview(db, r)
  },
  async clientReviewAnswer(token, decision, comment, name) {
    const db = readDemo()
    const r = db.client_reviews.find((x) => x.token === token)
    if (!r) throw new ApiError('Este link no existe o fue anulado.', 404)
    if (new Date(r.expires_at).getTime() < Date.now()) throw new ApiError('Este link venció.', 410)
    if (r.status !== 'pendiente') throw new ApiError('Ya respondiste este link.', 409)
    const now = new Date().toISOString()
    Object.assign(r, { status: decision, comment: comment || null, client_name: name || null, responded_at: now })
    const task = db.tasks.find((t) => t.id === r.task_id)
    if (task) {
      const who = name || 'El cliente'
      const base = () => ({ id: crypto.randomUUID(), workspace_id: r.workspace_id, created_at: now })
      const text = decision === 'aprobado' ? `✅ ${who} (cliente) aprobó la versión ${r.version}${comment ? `: ${comment}` : ''}` : `↩ ${who} (cliente) pidió cambios en la versión ${r.version}: ${comment}`
      db.comments.push({ ...base(), task_id: task.id, author_id: null, message: text })
      if (decision === 'cambios' && task.current_version === r.version && task.stage === 'aprobado') {
        Object.assign(task, { stage: 'en_trabajo', current_version: task.current_version + 1, updated_at: now })
      }
      const targets = new Set([task.assignee_id, r.created_by].filter(Boolean) as string[])
      const msg = decision === 'aprobado' ? `✅ El cliente aprobó "${task.title}"` : `↩ El cliente pidió cambios en "${task.title}"`
      targets.forEach((u) => db.notifications.push({ ...base(), user_id: u, type: decision === 'aprobado' ? 'client_approved' : 'client_changes', entity_type: 'task', entity_id: task.id, message: msg, read_at: null }))
      db.activity_log.push({ ...base(), user_id: null, entity_type: 'task', entity_id: task.id, action: decision === 'aprobado' ? 'el cliente aprobó' : 'el cliente pidió cambios en', metadata: { title: task.title } })
    }
    writeDemo(db)
    localChange.forEach((cb) => cb('*'))
    return demoPublicReview(db, r)
  },
}

function demoPublicReview(db: DB, r: DB['client_reviews'][number]): PublicReview {
  const task = db.tasks.find((t) => t.id === r.task_id)
  const files = db.task_files.filter((f) => f.task_id === r.task_id && f.version === r.version)
  return {
    task_title: task?.title ?? 'Tarea',
    client_name: db.clients.find((c) => c.id === task?.client_id)?.name ?? null,
    version: r.version,
    status: r.status,
    comment: r.comment,
    client_answer_name: r.client_name,
    responded_at: r.responded_at,
    expires_at: r.expires_at,
    expired: new Date(r.expires_at).getTime() < Date.now(),
    files: files
      .filter((f) => demoPieces.has(f.path))
      .map((f) => ({ kind: f.kind, url: demoPieces.get(f.path)!, thumb: f.thumb_path ? demoPieces.get(f.thumb_path) ?? null : null, name: f.name, width: f.width, height: f.height })),
  }
}

// =====================================================================
// MODO SUPABASE — base real, compartida entre Pablo y Yamila.
// =====================================================================

function sb() {
  if (!supabase) throw new Error('Supabase no está configurado')
  return supabase
}

const supabaseApi: Api = {
  mode: 'supabase',
  async getUserId() {
    const { data } = await sb().auth.getSession()
    return data.session?.user.id ?? null
  },
  async signIn(email, password) {
    const { error } = await sb().auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : error.message)
  },
  signInDemo() {},
  async signOut() {
    await sb().auth.signOut()
  },
  async updatePassword(password) {
    const { error } = await sb().auth.updateUser({ password })
    if (error) throw new Error(error.message)
  },
  onAuthChange(cb) {
    const { data } = sb().auth.onAuthStateChange((_e, session) => cb(session?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  },
  async loadWorkspace(userId) {
    const { data: mine, error } = await sb()
      .from('workspace_members')
      .select('workspace_id')
      .eq('user_id', userId)
      .limit(1)
    if (error) throw error
    if (!mine || mine.length === 0) {
      throw new Error('Tu usuario todavía no pertenece a ningún workspace. Corré supabase/alta-equipo.sql.')
    }
    const workspaceId = mine[0].workspace_id as string
    const { data: rows, error: e2 } = await sb()
      .from('workspace_members')
      .select('user_id, role, profiles(name, avatar_url)')
      .eq('workspace_id', workspaceId)
    if (e2) throw e2
    const members: Member[] = (rows ?? []).map((r) => {
      const p = (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles) as { name: string; avatar_url: string | null } | null
      return { id: r.user_id as string, role: r.role as Member['role'], name: p?.name ?? 'Sin nombre', avatar_url: p?.avatar_url }
    })
    return { workspaceId, members }
  },
  async loadAll(workspaceId) {
    const entries = await Promise.all(
      TABLES.map(async (t) => {
        try {
          return [t, await supabaseApi.loadTable(t, workspaceId)] as const
        } catch (e) {
          // Si una tabla nueva todavía no existe (falta correr un SQL), la app sigue andando sin ella
          const msg = (e as { message?: string })?.message ?? ''
          if (/does not exist|Could not find the table|schema cache/i.test(msg)) {
            console.warn(`Tabla "${t}" no disponible todavía: corré el SQL de la última versión.`)
            return [t, []] as const
          }
          throw e
        }
      }),
    )
    return Object.fromEntries(entries) as unknown as DB
  },
  async loadTable(table, workspaceId) {
    // Historial: solo lo más reciente (no hace falta traer años de avisos)
    const recent: Partial<Record<string, number>> = { activity_log: 300, notifications: 300, messages: 600 }
    const limit = recent[table]
    if (limit) {
      const { data, error } = await sb().from(table).select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(limit)
      if (error) throw error
      return ((data ?? []) as { created_at: string }[]).reverse() as never
    }
    // El resto, completo: Supabase devuelve como máximo 1000 filas por pedido, así que se pide de a páginas
    const PAGE = 1000
    const rows: unknown[] = []
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await sb().from(table).select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: true }).order('id').range(from, from + PAGE - 1)
      if (error) throw error
      rows.push(...(data ?? []))
      if (!data || data.length < PAGE) break
    }
    return rows as never
  },
  async insert(table, row, workspaceId) {
    const { data, error } = await sb().from(table).insert({ ...row, workspace_id: workspaceId }).select().single()
    if (error) throw error
    return data as never
  },
  async update(table, id, patch) {
    const { error } = await sb().from(table).update(patch as never).eq('id', id)
    if (error) throw error
  },
  async remove(table, id) {
    const { error } = await sb().from(table).delete().eq('id', id)
    if (error) throw error
  },
  subscribe(workspaceId, onChange) {
    const channel = sb().channel(`mdos-data-${workspaceId}`)
    for (const t of TABLES) {
      // Altas y cambios: solo los de este workspace
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: t, filter: `workspace_id=eq.${workspaceId}` }, () => onChange(t))
      channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: t, filter: `workspace_id=eq.${workspaceId}` }, () => onChange(t))
      // Supabase no permite filtrar los borrados: se escuchan todos y se recarga la tabla
      channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table: t }, () => onChange(t))
    }
    channel.subscribe()
    return () => {
      sb().removeChannel(channel)
    }
  },
  onProfilesChange(cb) {
    const channel = sb()
      .channel('mdos-profiles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => cb())
      .subscribe()
    return () => {
      sb().removeChannel(channel)
    }
  },
  async uploadAvatar(userId, file) {
    const path = `${userId}/avatar-${Date.now()}.jpg`
    const { error } = await sb().storage.from('avatars').upload(path, file, { contentType: 'image/jpeg', upsert: false })
    if (error) throw new Error(error.message)
    return sb().storage.from('avatars').getPublicUrl(path).data.publicUrl
  },
  async uploadPiece(path, file, contentType, onProgress) {
    // Se usa XHR (y no el SDK) para poder mostrar el porcentaje de subida de los videos
    const { data } = await sb().auth.getSession()
    const token = data.session?.access_token
    if (!token) throw new Error('Tu sesión venció: volvé a entrar')
    const encoded = path.split('/').map(encodeURIComponent).join('/')
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/piezas/${encoded}`)
      xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.setRequestHeader('apikey', SUPABASE_KEY)
      xhr.setRequestHeader('Content-Type', contentType)
      xhr.setRequestHeader('x-upsert', 'false')
      xhr.setRequestHeader('cache-control', 'max-age=31536000')
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve()
        let msg = xhr.responseText
        try {
          msg = JSON.parse(xhr.responseText).message ?? msg
        } catch {
          /* ignore */
        }
        if (xhr.status === 413 || /too large|exceeded the maximum/i.test(msg)) msg = 'el archivo pesa más de 50 MB'
        else if (/bucket not found/i.test(msg)) msg = 'falta correr supabase/ajustes-v0.5.sql'
        else if (/mime type/i.test(msg)) msg = 'ese tipo de archivo no se acepta (solo imágenes y videos)'
        reject(new Error(msg || `error ${xhr.status}`))
      }
      xhr.onerror = () => reject(new Error('Failed to fetch'))
      xhr.send(file)
    })
  },
  async pieceUrls(paths) {
    if (paths.length === 0) return {}
    const { data, error } = await sb().storage.from('piezas').createSignedUrls(paths, 3600)
    if (error) throw new Error(error.message)
    return Object.fromEntries((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]))
  },
  async pieceDownloadUrl(path, name) {
    const { data, error } = await sb().storage.from('piezas').createSignedUrl(path, 600, { download: name })
    if (error) throw new Error(error.message)
    return data.signedUrl
  },
  async askAssistant(payload) {
    const { data, error } = await sb().functions.invoke('asistente', { body: payload })
    if (error) {
      // Leer el mensaje que manda la función (tope diario, saldo, etc.)
      const ctx = (error as { context?: Response }).context
      let msg = ''
      if (ctx && typeof ctx.json === 'function') {
        try {
          msg = (await ctx.json())?.error ?? ''
        } catch {
          /* ignore */
        }
      }
      if (!msg && /not found|404|failed to send/i.test(error.message)) msg = 'El asistente todavía no está instalado en Supabase'
      throw new Error(msg || error.message)
    }
    return (data as { text?: string })?.text ?? ''
  },
  async loadBriefing(userId, day) {
    const { data, error } = await sb().from('ai_briefings').select('body').eq('user_id', userId).eq('day', day).maybeSingle()
    if (error) return null
    return (data as { body?: string } | null)?.body ?? null
  },
  async removePieces(paths) {
    if (paths.length === 0) return
    const { error } = await sb().storage.from('piezas').remove(paths)
    if (error) throw new Error(error.message)
  },
  async updateProfile(userId, patch) {
    const { error } = await sb().from('profiles').update(patch).eq('id', userId)
    if (error) throw new Error(error.message)
  },
  async pushPublicKey() {
    const { data, error } = await sb().functions.invoke('avisos', { body: { action: 'clave' } })
    if (error) {
      if (/not found|404|failed to send/i.test(error.message)) throw new Error('Falta instalar la función "avisos" en Supabase')
      throw new Error(error.message)
    }
    const key = (data as { publicKey?: string })?.publicKey
    if (!key) throw new Error('Faltan las claves VAPID en los secretos de Supabase')
    return key
  },
  async savePushSubscription(workspaceId, userId, sub) {
    const { error } = await sb()
      .from('push_subscriptions')
      .upsert({ workspace_id: workspaceId, user_id: userId, ...sub }, { onConflict: 'endpoint' })
    if (error) throw new Error(/does not exist|schema cache/i.test(error.message) ? 'falta correr supabase/ajustes-v0.19.sql' : error.message)
  },
  async removePushSubscription(endpoint) {
    await sb().from('push_subscriptions').delete().eq('endpoint', endpoint)
  },
  sendPush(payload) {
    sb()
      .functions.invoke('avisos', { body: { action: 'enviar', ...payload } })
      .catch(() => {})
  },
  async clientReviewGet(token) {
    return await callClientFn('GET', token)
  },
  async clientReviewAnswer(token, decision, comment, name) {
    return await callClientFn('POST', token, { decision, comment, name })
  },
  presence(workspaceId, userId, onChange) {
    const channel = sb().channel(`mdos-presence-${workspaceId}`, { config: { presence: { key: userId } } })
    channel
      .on('presence', { event: 'sync' }, () => onChange(Object.keys(channel.presenceState())))
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') await channel.track({ online_at: new Date().toISOString() })
      })
    return () => {
      sb().removeChannel(channel)
    }
  },
}

/** Página pública del cliente: habla con la función "cliente" sin sesión. */
async function callClientFn(method: 'GET' | 'POST', token: string, body?: unknown): Promise<PublicReview> {
  let res: Response
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/cliente?token=${encodeURIComponent(token)}`, {
      method,
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify({ token, ...body }) : undefined,
    })
  } catch {
    throw new ApiError('No hay conexión. Revisá internet y volvé a intentar.', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? 'No se pudo abrir el link.', res.status)
  return data as PublicReview
}

/** Notifica a la app de la misma pestaña cuando cambia algo en modo demo. */
export function onLocalDemoChange(cb: (table: TableName | '*') => void) {
  localChange.add(cb)
  return () => localChange.delete(cb)
}

export const api: Api = supabase ? supabaseApi : demoApi
