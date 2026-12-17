export type Stage = 'pendiente' | 'en_trabajo' | 'revision' | 'aprobado'
export type OutputStatus = 'sin_programar' | 'programado' | 'listo'
export type Priority = 'alta' | 'media' | 'baja'
export type Area = 'client_work' | 'internal' | 'sales' | 'administration'
export type TaskType =
  | 'reel' | 'post' | 'historia' | 'carrusel' | 'propuesta_web' | 'propuesta_redes'
  | 'sitio_web' | 'branding' | 'administracion' | 'venta' | 'otro'
export type ClientStatus = 'activo' | 'pausado' | 'finalizado'
export type DealStatus = 'nuevo_contacto' | 'propuesta_enviada' | 'seguimiento' | 'ganada' | 'perdida'
export type LinkType = 'canva' | 'drive' | 'capcut' | 'github' | 'web' | 'documento' | 'otro'
export type EventType = 'reunion' | 'grabacion' | 'visita' | 'otro'
export type Role = 'admin' | 'member'

export interface Member {
  id: string
  name: string
  avatar_url?: string | null
  role: Role
}

interface Base {
  id: string
  workspace_id: string
  created_at: string
}

export interface ClientLink { label: string; url: string }

export interface Client extends Base {
  name: string
  status: ClientStatus
  service?: string | null
  contact_name?: string | null
  phone?: string | null
  email?: string | null
  instagram?: string | null
  website?: string | null
  address?: string | null
  notes?: string | null
  links: ClientLink[]
}

export interface Project extends Base {
  client_id: string | null
  name: string
  description?: string | null
  status: ClientStatus
  start_date?: string | null
  due_date?: string | null
}

export interface Deal extends Base {
  name: string
  company?: string | null
  status: DealStatus
  service?: string | null
  estimated_value?: number | null
  owner_id?: string | null
  next_action?: string | null
  next_action_date?: string | null
  notes?: string | null
  lost_reason?: string | null
  client_id?: string | null
}

export interface Task extends Base {
  client_id: string | null
  project_id: string | null
  deal_id: string | null
  title: string
  description?: string | null
  type: TaskType
  area: Area
  assignee_id: string | null
  reviewer_id: string | null
  stage: Stage
  output_status: OutputStatus
  priority: Priority
  requires_review: boolean
  blocked: boolean
  blocked_reason?: string | null
  due_date: string | null
  scheduled_at: string | null
  current_version: number
  created_by: string | null
  requested_by?: string | null
  updated_at?: string | null
  updated_by?: string | null
}

export interface TaskReview extends Base {
  task_id: string
  version: number
  reviewer_id: string | null
  decision: 'aprobado' | 'cambios_solicitados'
  comment?: string | null
  is_exception: boolean
}

export interface Comment extends Base {
  task_id: string
  author_id: string | null
  message: string
}

export interface TaskLink extends Base {
  task_id: string
  type: LinkType
  label?: string | null
  url: string
}

export interface Idea extends Base {
  title: string
  content?: string | null
  position_x: number
  position_y: number
  color: string
  created_by: string | null
  converted_task_id: string | null
}

export interface CalEvent extends Base {
  title: string
  type: EventType
  client_id: string | null
  project_id: string | null
  starts_at: string
  ends_at: string | null
  location?: string | null
  notes?: string | null
}

export interface Payment extends Base {
  client_id: string
  project_id: string | null
  description: string
  amount: number
  status: 'pending' | 'paid'
  due_date: string | null
  paid_at: string | null
  /** Abono mensual: se crea solo el del mes siguiente */
  recurring?: boolean
  /** Todos los meses de un mismo abono comparten este id */
  series_id?: string | null
  /** Mes del abono (YYYY-MM) */
  period?: string | null
}

/** Tiempo dedicado a una tarea: con el reloj (ended_at vacío = corriendo) o cargado a mano. */
export interface TimeEntry extends Base {
  task_id: string
  user_id: string
  started_at: string
  ended_at: string | null
  /** Minutos totales (se guarda al parar el reloj o al cargar a mano) */
  minutes: number | null
  note?: string | null
}

export type ClientReviewStatus = 'pendiente' | 'aprobado' | 'cambios'

/** Link secreto para que el cliente apruebe o pida cambios sin tener cuenta. */
export interface ClientReview extends Base {
  task_id: string
  version: number
  token: string
  expires_at: string
  status: ClientReviewStatus
  comment: string | null
  client_name: string | null
  responded_at: string | null
  created_by: string | null
}

export interface Activity extends Base {
  user_id: string | null
  entity_type: string
  entity_id: string
  action: string
  metadata?: Record<string, unknown> | null
}

export interface Notification extends Base {
  user_id: string
  type: string
  entity_type?: string | null
  entity_id?: string | null
  message: string
  read_at: string | null
}

export type MessageKind = 'text' | 'image' | 'video' | 'audio' | 'sticker' | 'buzz'

export interface MessageAttachment {
  /** Ruta en la carpeta privada "piezas" (fotos, videos y audios) */
  path?: string
  thumb_path?: string | null
  mime?: string
  size?: number
  width?: number | null
  height?: number | null
  /** Segundos (audios y videos) */
  duration?: number | null
  name?: string
  /** Para los stickers: cuál de la colección */
  sticker?: string
  /** Respuesta a otro mensaje (como en WhatsApp) */
  reply_to?: MessageReply | null
}

/** Cita del mensaje al que se responde. Se guarda una copia del texto por si el original se borra. */
export interface MessageReply {
  id: string
  author_id: string | null
  /** Texto corto del original (o la parte que se eligió) */
  preview: string
  kind?: MessageKind
}

export interface Message extends Base {
  author_id: string | null
  body: string
  pinned: boolean
  task_id: string | null
  /** Puede faltar en mensajes viejos: se toma como texto */
  kind?: MessageKind
  attachment?: MessageAttachment | null
}

export interface TaskFile extends Base {
  task_id: string
  kind: 'image' | 'video'
  /** Ruta dentro de la carpeta privada "piezas" */
  path: string
  thumb_path: string | null
  name: string | null
  mime: string | null
  size: number
  width: number | null
  height: number | null
  duration: number | null
  /** Versión de la tarea cuando se subió (1, 2, 3… según los pedidos de cambios) */
  version: number
  position: number
  created_by: string | null
}

export interface Tables {
  clients: Client
  projects: Project
  deals: Deal
  tasks: Task
  task_reviews: TaskReview
  comments: Comment
  task_links: TaskLink
  ideas: Idea
  events: CalEvent
  payments: Payment
  activity_log: Activity
  notifications: Notification
  messages: Message
  task_files: TaskFile
  time_entries: TimeEntry
  client_reviews: ClientReview
}

export type TableName = keyof Tables
export const TABLES: TableName[] = [
  'clients', 'projects', 'deals', 'tasks', 'task_reviews', 'comments',
  'task_links', 'ideas', 'events', 'payments', 'activity_log', 'notifications', 'messages', 'task_files',
  'time_entries', 'client_reviews',
]

export type DB = { [K in TableName]: Tables[K][] }
