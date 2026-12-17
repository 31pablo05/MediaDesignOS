// ==========================================================
// MediaDesign OS — función "avisos"
// Manda las notificaciones push (Web Push) para que lleguen con la app cerrada:
// zumbidos, pedidos de tareas, revisiones, cambios, aprobaciones y mensajes del Canal.
//
// Secretos que necesita (Edge Functions → Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  → se generan con: npx web-push generate-vapid-keys
//   VAPID_SUBJECT                        → mailto:tu-email (lo piden los servicios de push)
// ==========================================================
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

/** Clave con permisos de administrador (la inyecta Supabase en todas las funciones). */
function serviceKey(): string {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default
    if (k) return k
  } catch {
    /* proyecto con claves viejas */
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

/** Los avisos viejos no se mandan (por si alguien reintenta con un id de hace días). */
const FRESH_MS = 10 * 60 * 1000

interface Push {
  title: string
  body: string
  url: string
  tag: string
  buzz?: boolean
}

function preview(m: { kind?: string | null; body?: string | null }): string {
  const text = (m.body ?? '').trim()
  switch (m.kind) {
    case 'image':
      return text ? `📷 ${text}` : '📷 Foto'
    case 'video':
      return text ? `🎬 ${text}` : '🎬 Video'
    case 'audio':
      return '🎤 Nota de voz'
    case 'sticker':
      return 'Mandó un sticker'
    default:
      return text || 'Mensaje nuevo'
  }
}

/** Manda un push a todos los dispositivos de esas personas. Borra los que ya no existen. */
async function sendTo(admin: SupabaseClient, userIds: string[], push: Push, onlyChat = false): Promise<number> {
  if (userIds.length === 0) return 0
  let q = admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').in('user_id', userIds)
  if (onlyChat) q = q.eq('chat', true)
  const { data: subs } = await q
  let sent = 0
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(push), { TTL: 60 * 60 * 24, urgency: push.buzz ? 'high' : 'normal' })
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        // 404/410: el dispositivo se dio de baja (desinstaló la app, borró datos…)
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id)
        else console.error('push falló', code, (e as Error).message)
      }
    }),
  )
  return sent
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!publicKey || !privateKey) return json({ error: 'Faltan los secretos VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en Supabase' }, 500)

  let body: { action?: string; notification_ids?: string[]; message_id?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Pedido inválido' }, 400)
  }

  // La app pide la clave pública para suscribir el dispositivo
  if (body.action === 'clave') return json({ publicKey })

  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:hola@mediadesign.com.ar', publicKey, privateKey)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } })

  // Quién llama: tiene que ser alguien del equipo con sesión iniciada
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: userData } = await admin.auth.getUser(token)
  const uid = userData.user?.id
  if (!uid) return json({ error: 'Sesión no válida' }, 401)
  const { data: memberships } = await admin.from('workspace_members').select('workspace_id').eq('user_id', uid)
  const workspaces = new Set((memberships ?? []).map((m) => m.workspace_id as string))
  const fresh = (iso: string) => Date.now() - new Date(iso).getTime() < FRESH_MS

  let sent = 0

  // Avisos (pedidos, revisiones, zumbidos de revisión, aprobaciones…)
  const ids = (body.notification_ids ?? []).slice(0, 10)
  if (ids.length) {
    const { data: rows } = await admin.from('notifications').select('*').in('id', ids)
    for (const n of rows ?? []) {
      if (!workspaces.has(n.workspace_id) || !fresh(n.created_at)) continue
      const nudge = n.type === 'nudge'
      sent += await sendTo(admin, [n.user_id], {
        title: nudge ? '🔔 Zumbido — MediaDesign OS' : 'MediaDesign OS',
        body: n.message,
        url: n.entity_type === 'task' && n.entity_id ? `/?tarea=${n.entity_id}` : '/',
        tag: `mdos-aviso-${n.id}`,
        buzz: nudge,
      })
    }
  }

  // Mensajes del Canal: le llegan a los demás del equipo
  if (body.message_id) {
    const { data: m } = await admin.from('messages').select('*').eq('id', body.message_id).maybeSingle()
    if (m && workspaces.has(m.workspace_id) && m.author_id === uid && fresh(m.created_at)) {
      const { data: author } = await admin.from('profiles').select('name').eq('id', uid).maybeSingle()
      const name = author?.name ?? 'Tu socio/a'
      const { data: others } = await admin.from('workspace_members').select('user_id').eq('workspace_id', m.workspace_id).neq('user_id', uid)
      const buzz = m.kind === 'buzz'
      sent += await sendTo(
        admin,
        (others ?? []).map((o) => o.user_id as string),
        {
          title: buzz ? `🔔 ${name} te mandó un zumbido` : `${name} en el Canal`,
          body: buzz ? (m.body || '¡Bzzz!') : preview(m),
          url: '/canal',
          tag: buzz ? `mdos-zumbido-${m.id}` : 'mdos-canal',
          buzz,
        },
        !buzz, // los mensajes comunes solo a quien dejó activado "también el Canal"
      )
    }
  }

  return json({ sent })
})
