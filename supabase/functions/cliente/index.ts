// ==========================================================
// MediaDesign OS — función "cliente"
// Página de aprobación para el cliente (sin cuenta): con el link secreto
// ve las piezas de la versión y responde Aprobar o Pedir cambios.
//
// IMPORTANTE: en Supabase, esta función va con "Verify JWT" APAGADO,
// porque el cliente no inicia sesión. La seguridad es el token secreto del link.
// Para avisar al equipo con la app cerrada usa los mismos secretos VAPID que "avisos".
// ==========================================================
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function serviceKey(): string {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default
    if (k) return k
  } catch {
    /* proyecto con claves viejas */
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

interface Review {
  id: string
  workspace_id: string
  task_id: string
  version: number
  token: string
  expires_at: string
  status: 'pendiente' | 'aprobado' | 'cambios'
  comment: string | null
  client_name: string | null
  responded_at: string | null
  created_by: string | null
}

/** Lo que ve el cliente: título, versión, piezas (con enlaces que duran 1 hora) y su respuesta si ya respondió. */
async function publicView(admin: SupabaseClient, r: Review) {
  const { data: task } = await admin.from('tasks').select('title, client_id').eq('id', r.task_id).maybeSingle()
  const { data: client } = task?.client_id ? await admin.from('clients').select('name').eq('id', task.client_id).maybeSingle() : { data: null }
  const { data: files } = await admin.from('task_files').select('kind, path, thumb_path, name, width, height').eq('task_id', r.task_id).eq('version', r.version).order('position')
  const paths = (files ?? []).flatMap((f) => [f.path, f.thumb_path]).filter(Boolean) as string[]
  const urls: Record<string, string> = {}
  if (paths.length) {
    const { data } = await admin.storage.from('piezas').createSignedUrls(paths, 3600)
    ;(data ?? []).forEach((d) => d.path && d.signedUrl && (urls[d.path] = d.signedUrl))
  }
  return {
    task_title: task?.title ?? 'Pieza',
    client_name: client?.name ?? null,
    version: r.version,
    status: r.status,
    comment: r.comment,
    client_answer_name: r.client_name,
    responded_at: r.responded_at,
    expires_at: r.expires_at,
    expired: new Date(r.expires_at).getTime() < Date.now(),
    files: (files ?? [])
      .filter((f) => urls[f.path])
      .map((f) => ({ kind: f.kind, url: urls[f.path], thumb: f.thumb_path ? urls[f.thumb_path] ?? null : null, name: f.name, width: f.width, height: f.height })),
  }
}

/** Aviso push al equipo (si configuraron los secretos VAPID y activaron los avisos). */
async function push(admin: SupabaseClient, userIds: string[], payload: { title: string; body: string; url: string; tag: string }) {
  const pub = Deno.env.get('VAPID_PUBLIC_KEY')
  const priv = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!pub || !priv || userIds.length === 0) return
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:hola@mediadesign.com.ar', pub, priv)
  const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', userIds)
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400, urgency: 'high' })
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id)
      }
    }),
  )
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } })

  let body: { token?: string; decision?: string; comment?: string; name?: string } = {}
  if (req.method === 'POST') {
    try {
      body = await req.json()
    } catch {
      return json({ error: 'Pedido inválido' }, 400)
    }
  } else if (req.method !== 'GET') return json({ error: 'Método no permitido' }, 405)

  const token = (body.token ?? new URL(req.url).searchParams.get('token') ?? '').trim()
  if (!/^[\w-]{20,64}$/.test(token)) return json({ error: 'Este link no existe.' }, 404)

  const { data: review } = await admin.from('client_reviews').select('*').eq('token', token).maybeSingle()
  if (!review) return json({ error: 'Este link no existe o fue anulado.' }, 404)
  const r = review as Review

  if (req.method === 'GET') {
    if (r.status === 'pendiente' && new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'Este link venció.' }, 410)
    return json(await publicView(admin, r))
  }

  // ---------- Respuesta del cliente ----------
  if (new Date(r.expires_at).getTime() < Date.now()) return json({ error: 'Este link venció. Pedí uno nuevo.' }, 410)
  if (r.status !== 'pendiente') return json({ error: 'Este link ya fue respondido.' }, 409)
  const decision = body.decision === 'aprobado' ? 'aprobado' : body.decision === 'cambios' ? 'cambios' : null
  if (!decision) return json({ error: 'Respuesta inválida' }, 400)
  const comment = (body.comment ?? '').trim().slice(0, 2000)
  const name = (body.name ?? '').trim().slice(0, 80)
  if (decision === 'cambios' && !comment) return json({ error: 'Contanos qué te gustaría cambiar.' }, 400)

  const now = new Date().toISOString()
  // Se marca respondido solo si seguía pendiente (evita doble respuesta con dos toques)
  const { data: updated } = await admin
    .from('client_reviews')
    .update({ status: decision, comment: comment || null, client_name: name || null, responded_at: now })
    .eq('id', r.id)
    .eq('status', 'pendiente')
    .select('*')
    .maybeSingle()
  if (!updated) return json({ error: 'Este link ya fue respondido.' }, 409)

  const { data: task } = await admin.from('tasks').select('*').eq('id', r.task_id).maybeSingle()
  if (task) {
    const who = name || 'El cliente'
    // Queda como comentario en la tarea (historial)
    await admin.from('comments').insert({
      workspace_id: r.workspace_id,
      task_id: task.id,
      author_id: null,
      message: decision === 'aprobado' ? `✅ ${who} (cliente) aprobó la versión ${r.version}${comment ? `: ${comment}` : ''}` : `↩ ${who} (cliente) pidió cambios en la versión ${r.version}: ${comment}`,
    })
    // Si pidió cambios sobre la versión aprobada, la tarea vuelve a "En trabajo" con versión nueva
    if (decision === 'cambios' && task.stage === 'aprobado' && task.current_version === r.version) {
      await admin.from('tasks').update({ stage: 'en_trabajo', current_version: task.current_version + 1 }).eq('id', task.id)
    }
    const message = decision === 'aprobado' ? `✅ ${who} (cliente) aprobó "${task.title}"` : `↩ ${who} (cliente) pidió cambios en "${task.title}": ${comment.slice(0, 120)}`
    const targets = [...new Set([task.assignee_id, r.created_by].filter(Boolean) as string[])]
    const { data: notifs } = await admin
      .from('notifications')
      .insert(targets.map((user_id) => ({ workspace_id: r.workspace_id, user_id, type: decision === 'aprobado' ? 'client_approved' : 'client_changes', entity_type: 'task', entity_id: task.id, message, read_at: null })))
      .select('id, user_id')
    await admin.from('activity_log').insert({ workspace_id: r.workspace_id, user_id: null, entity_type: 'task', entity_id: task.id, action: decision === 'aprobado' ? 'el cliente aprobó' : 'el cliente pidió cambios en', metadata: { title: task.title } })
    await Promise.all(
      (notifs ?? []).map((n) => push(admin, [n.user_id], { title: decision === 'aprobado' ? '✅ Aprobó el cliente' : '↩ El cliente pidió cambios', body: message, url: `/?tarea=${task.id}`, tag: `mdos-aviso-${n.id}` })),
    )
  }

  return json(await publicView(admin, updated as Review))
})
