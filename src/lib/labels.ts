import type { Area, ClientStatus, DealStatus, EventType, LinkType, OutputStatus, Priority, Stage, Task, TaskType } from './types'

export const STAGES: Stage[] = ['pendiente', 'en_trabajo', 'revision', 'aprobado']

export const STAGE_LABEL: Record<Stage, string> = {
  pendiente: 'Pendiente',
  en_trabajo: 'En trabajo',
  revision: 'Revisión',
  aprobado: 'Aprobado',
}

/** "Aprobado" se muestra como "Completada" cuando la tarea no requiere revisión. */
export function stageLabel(task: Pick<Task, 'stage' | 'requires_review'>): string {
  if (task.stage === 'aprobado' && !task.requires_review) return 'Completada'
  return STAGE_LABEL[task.stage]
}

export const STAGE_STYLE: Record<Stage, { dot: string; badge: string; column: string }> = {
  pendiente: { dot: 'bg-slate-400', badge: 'bg-slate-100 text-slate-700', column: 'bg-slate-50' },
  en_trabajo: { dot: 'bg-sky-500', badge: 'bg-sky-100 text-sky-800', column: 'bg-sky-50/60' },
  revision: { dot: 'bg-amber-400', badge: 'bg-amber-100 text-amber-800', column: 'bg-amber-50/60' },
  aprobado: { dot: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-800', column: 'bg-emerald-50/60' },
}

export const TYPE_LABEL: Record<TaskType, string> = {
  reel: 'Reel',
  post: 'Post',
  historia: 'Historia',
  carrusel: 'Carrusel',
  propuesta_web: 'Propuesta web',
  propuesta_redes: 'Propuesta redes',
  sitio_web: 'Sitio web',
  branding: 'Branding',
  administracion: 'Administración',
  venta: 'Venta',
  otro: 'Otro',
}

export const AREA_LABEL: Record<Area, string> = {
  client_work: 'Cliente',
  internal: 'MediaDesign',
  sales: 'Ventas',
  administration: 'Administración',
}

export const PRIORITY_LABEL: Record<Priority, string> = { alta: 'Alta', media: 'Media', baja: 'Baja' }
export const PRIORITY_STYLE: Record<Priority, string> = {
  alta: 'bg-rose-100 text-rose-700',
  media: 'bg-violet-100 text-violet-700',
  baja: 'bg-sky-100 text-sky-700',
}

/** La salida usa 3 valores en la base y una etiqueta distinta según el tipo de tarea. */
export function outputLabel(type: TaskType, status: OutputStatus): string {
  if (status === 'sin_programar') return 'Sin programar'
  if (status === 'programado') return 'Programado'
  if (['reel', 'post', 'historia', 'carrusel'].includes(type)) return 'Publicado'
  if (type === 'sitio_web') return 'Deploy realizado'
  if (type === 'propuesta_web' || type === 'propuesta_redes') return 'Enviada'
  return 'Entregado'
}

export const CLIENT_STATUS_LABEL: Record<ClientStatus, string> = {
  activo: 'Activo',
  pausado: 'Pausado',
  finalizado: 'Finalizado',
}
export const CLIENT_STATUS_STYLE: Record<ClientStatus, string> = {
  activo: 'bg-emerald-100 text-emerald-700',
  pausado: 'bg-amber-100 text-amber-700',
  finalizado: 'bg-slate-200 text-slate-600',
}

export const DEAL_STAGES: DealStatus[] = ['nuevo_contacto', 'propuesta_enviada', 'seguimiento', 'ganada', 'perdida']
export const DEAL_LABEL: Record<DealStatus, string> = {
  nuevo_contacto: 'Nuevo contacto',
  propuesta_enviada: 'Propuesta enviada',
  seguimiento: 'Seguimiento',
  ganada: 'Ganada',
  perdida: 'Perdida',
}
export const DEAL_STYLE: Record<DealStatus, string> = {
  nuevo_contacto: 'bg-slate-100 text-slate-700',
  propuesta_enviada: 'bg-fuchsia-100 text-fuchsia-700',
  seguimiento: 'bg-amber-100 text-amber-800',
  ganada: 'bg-emerald-100 text-emerald-700',
  perdida: 'bg-rose-100 text-rose-700',
}

export const LINK_LABEL: Record<LinkType, string> = {
  canva: 'Canva',
  drive: 'Drive',
  capcut: 'CapCut',
  github: 'GitHub',
  web: 'Sitio web',
  documento: 'Documento',
  otro: 'Enlace',
}

export const EVENT_LABEL: Record<EventType, string> = {
  reunion: 'Reunión',
  grabacion: 'Grabación',
  visita: 'Visita',
  otro: 'Otro',
}
export const EVENT_DOT: Record<EventType, string> = {
  reunion: 'bg-sky-500',
  grabacion: 'bg-fuchsia-500',
  visita: 'bg-emerald-500',
  otro: 'bg-slate-400',
}

export const BLOCK_REASONS = [
  'Esperando cliente',
  'Esperando material',
  'Esperando información',
  'Esperando grabación',
  'Esperando aprobación externa',
  'Dependencia de otra tarea',
  'Otro',
]

export const IDEA_COLORS = ['#cffafe', '#fbcfe8', '#fef3c7', '#dcfce7', '#e0e7ff', '#ede9fe']
