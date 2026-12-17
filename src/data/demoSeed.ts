import { addDays, today } from '../lib/dates'
import type { DB, Member, Task } from '../lib/types'

export const DEMO_WORKSPACE = 'ws-mediadesign'
export const PABLO = 'u-pablo'
export const YAMILA = 'u-yamila'

export const DEMO_MEMBERS: Member[] = [
  { id: PABLO, name: 'Pablo', role: 'admin' },
  { id: YAMILA, name: 'Yamila', role: 'admin' },
]

/** Datos de ejemplo para ver la interfaz funcionando. Se pueden reiniciar desde Configuración. */
export function buildDemoDB(): DB {
  const t = today()
  const now = Date.now()
  const ago = (min: number) => new Date(now - min * 60_000).toISOString()
  const at = (dayOffset: number, hour: number, minute = 0) => {
    const [y, m, d] = addDays(t, dayOffset).split('-').map(Number)
    return new Date(y, m - 1, d, hour, minute).toISOString()
  }
  const ws = DEMO_WORKSPACE
  const base = (id: string, minAgo = 600) => ({ id, workspace_id: ws, created_at: ago(minAgo) })

  const clients: DB['clients'] = [
    { ...base('c-ims'), name: 'IMS — Instituto Médico del Sur', status: 'activo', service: 'Redes + Web', contact_name: 'Dra. Laura Méndez', phone: '+54 280 400-0000', email: 'comunicacion@ims.com.ar', instagram: '@ims', website: 'https://ims.com.ar', address: 'Trelew, Chubut', notes: 'Publican martes y jueves. Aprobaciones con la Dra. Méndez.', links: [{ label: 'Drive del cliente', url: 'https://drive.google.com' }, { label: 'Canva', url: 'https://canva.com' }, { label: 'Manual de marca', url: 'https://drive.google.com' }] },
    { ...base('c-santamaria'), name: 'Santa María', status: 'activo', service: 'Redes', contact_name: 'Lucía Torres', phone: '+54 280 400-1111', email: 'hola@santamaria.com', instagram: '@santamaria', website: null, address: null, notes: null, links: [{ label: 'Drive', url: 'https://drive.google.com' }] },
    { ...base('c-cmp'), name: 'Centro Médico de la Planta', status: 'activo', service: 'Web', contact_name: 'Martín Ruiz', phone: null, email: 'admin@cmp.com', instagram: '@cmp', website: null, address: null, notes: 'Nueva web institucional en desarrollo.', links: [{ label: 'GitHub', url: 'https://github.com' }] },
    { ...base('c-cai'), name: 'Club Atlético Independiente', status: 'activo', service: 'Redes', contact_name: null, phone: null, email: null, instagram: '@independientetw_oficial', website: null, address: 'Trelew', notes: null, links: [] },
    { ...base('c-pipina'), name: 'Pipina Pizza', status: 'activo', service: 'Contenido', contact_name: null, phone: null, email: null, instagram: null, website: null, address: null, notes: null, links: [] },
    { ...base('c-molinari'), name: 'Molinari Viajes', status: 'pausado', service: 'Redes', contact_name: null, phone: null, email: null, instagram: null, website: null, address: null, notes: 'Pausado hasta marzo.', links: [] },
  ]

  const projects: DB['projects'] = [
    { ...base('p-ims-mes'), client_id: 'c-ims', name: 'Gestión de contenido del mes', description: 'Plan mensual de redes', status: 'activo', start_date: addDays(t, -10), due_date: addDays(t, 20) },
    { ...base('p-ims-endo'), client_id: 'c-ims', name: 'Jornadas de Endoscopía', description: null, status: 'activo', start_date: addDays(t, -3), due_date: addDays(t, 12) },
    { ...base('p-sm-mes'), client_id: 'c-santamaria', name: 'Contenido mensual', description: null, status: 'activo', start_date: addDays(t, -8), due_date: addDays(t, 22) },
    { ...base('p-cmp-web'), client_id: 'c-cmp', name: 'Nueva web institucional', description: 'Astro + Vercel', status: 'activo', start_date: addDays(t, -20), due_date: addDays(t, 15) },
  ]

  const deals: DB['deals'] = [
    { ...base('d-bayron'), name: 'Seguridad Bayron', company: 'Seguridad Bayron', status: 'propuesta_enviada', service: 'Sitio web', estimated_value: 750000, owner_id: PABLO, next_action: 'Llamar para seguimiento', next_action_date: addDays(t, 2), notes: null, lost_reason: null, client_id: null },
    { ...base('d-vidasana'), name: 'Consultorio Vida Sana', company: 'Vida Sana', status: 'seguimiento', service: 'Web + Branding', estimated_value: 950000, owner_id: YAMILA, next_action: 'Mandar ejemplos de branding', next_action_date: addDays(t, -1), notes: null, lost_reason: null, client_id: null },
    { ...base('d-cafe'), name: 'Café del Parque', company: 'Café del Parque', status: 'nuevo_contacto', service: 'Redes sociales', estimated_value: 450000, owner_id: PABLO, next_action: 'Coordinar reunión', next_action_date: addDays(t, 4), notes: null, lost_reason: null, client_id: null },
    { ...base('d-patitas'), name: 'Veterinaria Patitas', company: 'Veterinaria Patitas', status: 'nuevo_contacto', service: 'Redes sociales', estimated_value: 350000, owner_id: YAMILA, next_action: 'Preparar propuesta', next_action_date: t, notes: null, lost_reason: null, client_id: null },
  ]

  const task = (id: string, p: Partial<Task>, minAgo = 500): Task => ({
    ...base(id, minAgo),
    client_id: null, project_id: null, deal_id: null,
    title: '', description: null, type: 'otro', area: 'client_work',
    assignee_id: null, reviewer_id: null, stage: 'pendiente', output_status: 'sin_programar',
    priority: 'media', requires_review: true, blocked: false, blocked_reason: null,
    due_date: null, scheduled_at: null, current_version: 1, created_by: PABLO,
    updated_at: ago(minAgo), updated_by: PABLO,
    ...p,
  })

  const tasks: Task[] = [
    task('t1', { title: 'Reel Ecografía', client_id: 'c-ims', project_id: 'p-ims-mes', type: 'reel', assignee_id: YAMILA, reviewer_id: PABLO, stage: 'revision', priority: 'alta', due_date: t, current_version: 2, created_by: YAMILA }),
    task('t2', { title: 'Historia Día del Corazón', client_id: 'c-ims', project_id: 'p-ims-mes', type: 'historia', assignee_id: YAMILA, stage: 'aprobado', due_date: addDays(t, 1), output_status: 'programado', scheduled_at: at(1, 16, 30) }),
    task('t3', { title: 'Carrusel prevención de invierno', client_id: 'c-santamaria', project_id: 'p-sm-mes', type: 'carrusel', assignee_id: YAMILA, stage: 'en_trabajo', due_date: addDays(t, 2) }),
    task('t4', { title: 'Ajustes web responsive', client_id: 'c-cmp', project_id: 'p-cmp-web', type: 'sitio_web', assignee_id: PABLO, stage: 'en_trabajo', priority: 'alta', blocked: true, blocked_reason: 'Esperando cliente — textos de la sección Servicios', due_date: t }),
    task('t5', { title: 'Planificación de contenido del mes', client_id: 'c-santamaria', project_id: 'p-sm-mes', type: 'otro', assignee_id: null, stage: 'pendiente', due_date: addDays(t, 3) }),
    task('t6', { title: 'Post institucional', client_id: 'c-ims', project_id: 'p-ims-mes', type: 'post', assignee_id: PABLO, stage: 'aprobado', output_status: 'listo', due_date: addDays(t, -2) }),
    task('t7', { title: 'Flyer jornadas de endoscopía', client_id: 'c-ims', project_id: 'p-ims-endo', type: 'post', assignee_id: YAMILA, stage: 'pendiente', priority: 'alta', due_date: addDays(t, 4), requested_by: PABLO }),
    task('t8', { title: 'Formulario de contacto + QA', client_id: 'c-cmp', project_id: 'p-cmp-web', type: 'sitio_web', assignee_id: PABLO, stage: 'revision', reviewer_id: YAMILA, due_date: addDays(t, 5) }),
    task('t9', { title: 'Reel partido del domingo', client_id: 'c-cai', type: 'reel', assignee_id: PABLO, stage: 'en_trabajo', due_date: addDays(t, 1) }),
    task('t10', { title: 'Fotos nuevas de la carta', client_id: 'c-pipina', type: 'otro', assignee_id: YAMILA, stage: 'pendiente', due_date: addDays(t, -1), priority: 'alta' }),
    // MediaDesign interno, ventas y administración
    task('t11', { title: 'Emitir factura IMS', client_id: 'c-ims', area: 'administration', type: 'administracion', requires_review: false, assignee_id: PABLO, stage: 'pendiente', due_date: t }),
    task('t12', { title: 'Preparar propuesta Veterinaria Patitas', area: 'sales', type: 'propuesta_redes', deal_id: 'd-patitas', assignee_id: YAMILA, reviewer_id: PABLO, stage: 'en_trabajo', due_date: addDays(t, 1), created_by: YAMILA }),
    task('t13', { title: 'Reel de marca MediaDesign — detrás de escena', area: 'internal', type: 'reel', assignee_id: null, stage: 'pendiente', due_date: addDays(t, 6) }),
    task('t14', { title: 'Actualizar portfolio de la web', area: 'internal', type: 'sitio_web', assignee_id: null, stage: 'pendiente', priority: 'baja', due_date: addDays(t, 10) }),
    task('t15', { title: 'Revisar cobro Santa María', client_id: 'c-santamaria', area: 'administration', type: 'administracion', requires_review: false, assignee_id: PABLO, stage: 'aprobado' }),
    task('t16', { title: 'Responder mails de clientes', area: 'internal', type: 'otro', requires_review: false, assignee_id: PABLO, stage: 'pendiente', priority: 'baja', due_date: t }),
    // Terminadas en meses anteriores (para ver "Números del estudio")
    task('t17', { title: 'Reel vacunación antigripal', client_id: 'c-ims', type: 'reel', assignee_id: YAMILA, reviewer_id: PABLO, stage: 'aprobado', output_status: 'listo', due_date: addDays(t, -32), current_version: 2 }, 50000),
    task('t18', { title: 'Carrusel horarios de verano', client_id: 'c-santamaria', type: 'carrusel', assignee_id: YAMILA, reviewer_id: PABLO, stage: 'aprobado', output_status: 'listo', due_date: addDays(t, -38) }, 58000),
    task('t19', { title: 'Landing jornadas de endoscopía', client_id: 'c-ims', type: 'sitio_web', assignee_id: PABLO, reviewer_id: YAMILA, stage: 'aprobado', output_status: 'listo', due_date: addDays(t, -45) }, 70000),
    task('t20', { title: 'Post fixture del torneo', client_id: 'c-cai', type: 'post', assignee_id: PABLO, reviewer_id: YAMILA, stage: 'aprobado', output_status: 'listo', due_date: addDays(t, -64) }, 95000),
    task('t21', { title: 'Historia promo 2x1', client_id: 'c-pipina', type: 'historia', assignee_id: YAMILA, reviewer_id: PABLO, stage: 'aprobado', output_status: 'listo', due_date: addDays(t, -70), current_version: 3 }, 104000),
    task('t22', { title: 'Reel aniversario del club', client_id: 'c-cai', type: 'reel', assignee_id: PABLO, reviewer_id: YAMILA, stage: 'aprobado', output_status: 'listo', due_date: addDays(t, -9) }, 16000),
  ]

  const task_reviews: DB['task_reviews'] = [
    { ...base('r1', 300), task_id: 't1', version: 1, reviewer_id: PABLO, decision: 'cambios_solicitados', comment: 'Cambiar la primera toma y reducir el texto.', is_exception: false },
    { ...base('r2', 900), task_id: 't2', version: 1, reviewer_id: PABLO, decision: 'aprobado', comment: null, is_exception: false },
    { ...base('r3', 1500), task_id: 't6', version: 1, reviewer_id: YAMILA, decision: 'aprobado', comment: null, is_exception: false },
    { ...base('r4', 48000), task_id: 't17', version: 1, reviewer_id: PABLO, decision: 'cambios_solicitados', comment: 'Más corto el cierre.', is_exception: false },
    { ...base('r5', 46500), task_id: 't17', version: 2, reviewer_id: PABLO, decision: 'aprobado', comment: null, is_exception: false },
    { ...base('r6', 56000), task_id: 't18', version: 1, reviewer_id: PABLO, decision: 'aprobado', comment: null, is_exception: false },
    { ...base('r7', 63000), task_id: 't19', version: 1, reviewer_id: YAMILA, decision: 'aprobado', comment: null, is_exception: false },
    { ...base('r8', 92000), task_id: 't20', version: 1, reviewer_id: YAMILA, decision: 'aprobado', comment: null, is_exception: false },
    { ...base('r9', 103000), task_id: 't21', version: 1, reviewer_id: PABLO, decision: 'cambios_solicitados', comment: 'Cambiar la tipografía.', is_exception: false },
    { ...base('r10', 102000), task_id: 't21', version: 2, reviewer_id: PABLO, decision: 'cambios_solicitados', comment: 'El precio más grande.', is_exception: false },
    { ...base('r11', 99000), task_id: 't21', version: 3, reviewer_id: PABLO, decision: 'aprobado', comment: null, is_exception: false },
    { ...base('r12', 14000), task_id: 't22', version: 1, reviewer_id: YAMILA, decision: 'aprobado', comment: null, is_exception: false },
  ]

  const comments: DB['comments'] = [
    { ...base('cm1', 200), task_id: 't1', author_id: YAMILA, message: 'Ya cambié la primera toma, fijate la versión 2.' },
    { ...base('cm2', 120), task_id: 't1', author_id: PABLO, message: 'Perfecto, la reviso a la tarde.' },
  ]

  const task_links: DB['task_links'] = [
    { ...base('l1'), task_id: 't1', type: 'capcut', label: 'Proyecto CapCut', url: 'https://capcut.com' },
    { ...base('l2'), task_id: 't1', type: 'drive', label: 'Tomas originales', url: 'https://drive.google.com' },
    { ...base('l3'), task_id: 't2', type: 'canva', label: 'Diseño en Canva', url: 'https://canva.com' },
    { ...base('l4'), task_id: 't4', type: 'github', label: 'Repo CMP', url: 'https://github.com' },
  ]

  const ideas: DB['ideas'] = [
    { ...base('i1'), title: 'Reel detrás de escena de una grabación', content: null, position_x: 40, position_y: 40, color: '#fef3c7', created_by: YAMILA, converted_task_id: null },
    { ...base('i2'), title: 'Carrusel: beneficios de tener web', content: 'Para nuestra cuenta', position_x: 300, position_y: 70, color: '#fbcfe8', created_by: PABLO, converted_task_id: null },
    { ...base('i3'), title: 'Historia efeméride instrumental', content: null, position_x: 560, position_y: 30, color: '#cffafe', created_by: YAMILA, converted_task_id: null },
    { ...base('i4'), title: 'Sección blog en la web', content: null, position_x: 90, position_y: 260, color: '#dcfce7', created_by: PABLO, converted_task_id: null },
    { ...base('i5'), title: 'Video testimonios de clientes', content: null, position_x: 400, position_y: 280, color: '#ede9fe', created_by: YAMILA, converted_task_id: null },
  ]

  const events: DB['events'] = [
    { ...base('e1'), title: 'Reunión con IMS', type: 'reunion', client_id: 'c-ims', project_id: null, starts_at: at(0, 10), ends_at: at(0, 10, 30), location: 'Zoom', notes: null },
    { ...base('e2'), title: 'Grabación testimonios', type: 'grabacion', client_id: 'c-cmp', project_id: null, starts_at: at(1, 11), ends_at: at(1, 13), location: 'Clínica', notes: null },
    { ...base('e3'), title: 'Planificación con Yamila', type: 'reunion', client_id: null, project_id: null, starts_at: at(2, 15), ends_at: at(2, 16), location: 'Estudio', notes: null },
    { ...base('e4'), title: 'Visita Santa María', type: 'visita', client_id: 'c-santamaria', project_id: null, starts_at: at(5, 9, 30), ends_at: null, location: null, notes: null },
  ]

  const payments: DB['payments'] = [
    { ...base('pay1'), client_id: 'c-ims', project_id: null, description: 'Abono mensual redes', amount: 350000, status: 'paid', due_date: addDays(t, -5), paid_at: addDays(t, -4), recurring: true, series_id: 'serie-ims', period: addDays(t, -5).slice(0, 7) },
    { ...base('pay2'), client_id: 'c-santamaria', project_id: null, description: 'Abono mensual redes', amount: 350000, status: 'pending', due_date: addDays(t, -2), paid_at: null, recurring: true, series_id: 'serie-sm', period: addDays(t, -2).slice(0, 7) },
    { ...base('pay3'), client_id: 'c-cmp', project_id: 'p-cmp-web', description: 'Web — anticipo 50%', amount: 300000, status: 'paid', due_date: addDays(t, -20), paid_at: addDays(t, -19) },
    { ...base('pay4'), client_id: 'c-cmp', project_id: 'p-cmp-web', description: 'Web — saldo 50%', amount: 300000, status: 'pending', due_date: addDays(t, 15), paid_at: null },
  ]

  const activity_log: DB['activity_log'] = [
    { ...base('a1', 15), user_id: YAMILA, entity_type: 'task', entity_id: 't1', action: 'envió a revisión', metadata: { title: 'Reel Ecografía' } },
    { ...base('a2', 60), user_id: PABLO, entity_type: 'task', entity_id: 't2', action: 'aprobó', metadata: { title: 'Historia Día del Corazón' } },
    { ...base('a3', 120), user_id: YAMILA, entity_type: 'task', entity_id: 't12', action: 'creó', metadata: { title: 'Preparar propuesta Veterinaria Patitas' } },
    { ...base('a4', 300), user_id: PABLO, entity_type: 'task', entity_id: 't1', action: 'solicitó cambios en', metadata: { title: 'Reel Ecografía' } },
    { ...base('a5', 420), user_id: PABLO, entity_type: 'task', entity_id: 't4', action: 'bloqueó', metadata: { title: 'Ajustes web responsive' } },
  ]

  const notifications: DB['notifications'] = [
    { ...base('n1', 15), user_id: PABLO, type: 'review_requested', entity_type: 'task', entity_id: 't1', message: 'Yamila te envió "Reel Ecografía" a revisión', read_at: null },
    { ...base('n2', 90), user_id: YAMILA, type: 'review_requested', entity_type: 'task', entity_id: 't8', message: 'Pablo te envió "Formulario de contacto + QA" a revisión', read_at: null },
    { ...base('n3', 60), user_id: YAMILA, type: 'approved', entity_type: 'task', entity_id: 't2', message: 'Pablo aprobó "Historia Día del Corazón"', read_at: null },
    { ...base('n4', 30), user_id: YAMILA, type: 'take_request', entity_type: 'task', entity_id: 't7', message: 'Pablo quiere tomar "Flyer jornadas de endoscopía" para ayudarte', read_at: null },
  ]

  const messages: DB['messages'] = [
    { ...base('m1', 1440), author_id: YAMILA, body: 'Los martes y jueves publicamos IMS. Las aprobaciones las da la Dra. Méndez.', pinned: true, task_id: null },
    { ...base('m2', 95), author_id: PABLO, body: 'Subí la versión 2 del reel de Ecografía, cuando puedas fijate.', pinned: false, task_id: 't1' },
    { ...base('m3', 40), author_id: YAMILA, body: 'Dale, a la tarde lo veo. ¿Me pasás el flyer de endoscopía si te sobra tiempo?', pinned: false, task_id: null },
  ]

  // Tiempo dedicado (horas cargadas a mano o con el reloj)
  const te = (id: string, task_id: string, user_id: string, daysAgo: number, minutes: number) => {
    const started = at(-daysAgo, 11)
    return { ...base(id, daysAgo * 1440), task_id, user_id, started_at: started, ended_at: started, minutes, note: null }
  }
  const time_entries: DB['time_entries'] = [
    te('te1', 't1', YAMILA, 3, 150), te('te2', 't1', YAMILA, 1, 90), te('te3', 't2', YAMILA, 4, 60),
    te('te4', 't6', PABLO, 6, 75), te('te5', 't4', PABLO, 2, 240), te('te6', 't4', PABLO, 1, 180),
    te('te7', 't3', YAMILA, 1, 120), te('te8', 't9', PABLO, 1, 100), te('te9', 't8', PABLO, 2, 210),
    te('te10', 't7', YAMILA, 0, 45), te('te11', 't22', PABLO, 12, 160),
  ]

  return { clients, projects, deals, tasks, task_reviews, comments, task_links, ideas, events, payments, activity_log, notifications, messages, task_files: [], time_entries, client_reviews: [] }
}
