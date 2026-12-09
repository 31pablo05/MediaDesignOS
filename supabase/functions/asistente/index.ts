// ==========================================================
// MediaDesign OS — función "asistente"
// Recibe el estado del estudio desde la app y le pregunta a Claude (Haiku).
// La clave de Anthropic vive SOLO acá, como secreto ANTHROPIC_API_KEY: nunca en la app.
// ==========================================================
import { createClient } from 'npm:@supabase/supabase-js@2'

const MODEL = 'claude-haiku-5-5'
const DAILY_LIMIT = 40 // consultas por persona por día (el resumen diario cuenta como una)

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const SYSTEM = `Sos el asistente interno de MediaDesign, un estudio digital de Trelew (Chubut, Argentina) que hacen dos socios: gestión de redes, contenido (placas, carruseles, reels, historias), diseño y sitios web.
Hablás en español rioplatense, con voseo, claro y directo, como un compañero de trabajo. Nada de relleno ni saludos largos.
Trabajás SOLO con los datos del estudio que vienen en el mensaje. Si algo no está en los datos, decilo; no inventes tareas, fechas ni clientes.
El flujo de una tarea es: Pendiente → En trabajo → Revisión (la revisa el otro socio) → Aprobado. Máximo 3 tareas en trabajo por persona.
Cuando des prioridades, tené en cuenta: lo vencido, lo que vence o se publica pronto y todavía no empezó, lo que espera revisión hace más de un día y lo bloqueado.
Para preparar contenido conviene empezar: reels unos 3 días antes de publicar, carruseles 2 días, placas e historias 1 día, webs con más margen.
Usá listas cortas cuando ayuden. Nombrá las tareas tal como figuran.`

const BRIEFING = `Armá el resumen del día para quien pregunta. Máximo 6 viñetas, cada una de una línea, empezando por lo más urgente.
Incluí: qué conviene empezar o terminar hoy (y por qué: fecha de publicación o vencimiento), qué tiene para revisar, qué le está esperando al otro, y si hay algo bloqueado o un cobro vencido.
Si en la agenda hay algo para MAÑANA (reunión, grabación, sesión de fotos, visita, entrega o publicación), sumá una viñeta que empiece con "Acordate que mañana…" con la hora y el cliente.
Si el día viene tranquilo, decilo en una línea y sugerí qué adelantar. No repitas datos que no sirvan para decidir.`

const CANAL = `Leé los mensajes del Canal (el chat interno entre los socios) y detectá compromisos, pendientes o ideas que se hablaron pero que NO están en la lista de "YA ANOTADO".
Buscá cosas como: "hay que…", "acordate de…", "el jueves grabamos…", "le dije al cliente que…", "estaría bueno hacer…", fechas y horarios pactados con clientes.
Ignorá charla casual, saludos y cosas que ya están anotadas aunque tengan otro nombre parecido. Si no hay nada nuevo, devolvé [].
Respondé SOLO con un array JSON (sin texto antes ni después), máximo 5 elementos, con esta forma:
[{"tipo":"tarea"|"evento"|"idea","titulo":"corto y claro","detalle":"una línea con el contexto","fecha":"YYYY-MM-DD o null","hora":"HH:mm o null","cliente":"nombre del cliente o null","cita":"la frase del chat de donde sale"}]
"evento" = algo con día (y si puede, hora) para el calendario: reuniones, grabaciones, sesiones de fotos, visitas. "tarea" = algo que alguien tiene que hacer o entregar. "idea" = propuesta sin compromiso.
Convertí fechas relativas ("mañana", "el jueves") a YYYY-MM-DD usando la fecha de cada mensaje.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  if (!apiKey) return json({ error: 'Falta cargar el secreto ANTHROPIC_API_KEY en Supabase' }, 500)

  // Cliente con la sesión de quien llama: todo pasa por las reglas de seguridad (RLS)
  const authHeader = req.headers.get('Authorization') ?? ''
  let publishable: string | undefined
  try {
    publishable = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default
  } catch {
    /* proyecto con claves viejas */
  }
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, publishable ?? Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  })
  const token = authHeader.replace(/^Bearer\s+/i, '')
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return json({ error: 'Sesión no válida: volvé a entrar' }, 401)
  const userId = userData.user.id

  let body: { mode?: string; workspace_id?: string; context?: string; messages?: { role: 'user' | 'assistant'; content: string }[]; day?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Pedido inválido' }, 400)
  }
  const mode = body.mode === 'resumen' || body.mode === 'canal' ? body.mode : 'chat'
  const workspaceId = body.workspace_id
  if (!workspaceId) return json({ error: 'Falta el workspace' }, 400)

  // Que sea integrante del workspace
  const { data: member } = await supabase.from('workspace_members').select('user_id').eq('workspace_id', workspaceId).eq('user_id', userId).maybeSingle()
  if (!member) return json({ error: 'No tenés acceso a este estudio' }, 403)

  // Tope diario
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const { count } = await supabase.from('ai_usage').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', since)
  if ((count ?? 0) >= DAILY_LIMIT) return json({ error: `Llegaste al tope de ${DAILY_LIMIT} consultas en 24 horas. Mañana se libera.` }, 429)

  const context = (body.context ?? '').slice(0, 60000)
  const history = (body.messages ?? []).slice(-12).map((m) => ({ role: m.role, content: String(m.content).slice(0, 4000) }))
  const messages =
    mode === 'resumen'
      ? [{ role: 'user', content: `DATOS DEL ESTUDIO\n${context}\n\n${BRIEFING}` }]
      : mode === 'canal'
      ? [{ role: 'user', content: `${context}\n\n${CANAL}` }]
      : [{ role: 'user', content: `DATOS DEL ESTUDIO (actualizados recién)\n${context}` }, { role: 'assistant', content: 'Listo, tengo los datos del estudio. ¿En qué te ayudo?' }, ...history]

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    // Haiku 5.5 piensa antes de responder y ese pensamiento cuenta dentro de max_tokens:
    // con topes chicos se gastaba todo pensando y devolvía texto vacío. Esfuerzo bajo + margen amplio.
    body: JSON.stringify({ model: MODEL, max_tokens: 4000, output_config: { effort: 'low' }, system: SYSTEM, messages }),
  })
  const data = await res.json()
  if (!res.ok) {
    const msg = data?.error?.message ?? `error ${res.status}`
    const friendly = /credit|balance/i.test(msg) ? 'Se terminó el saldo de la cuenta de Claude: hay que cargar créditos en platform.claude.com.' : msg
    return json({ error: friendly }, 502)
  }
  const text = (data.content ?? []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n').trim()
  if (!text) return json({ error: data.stop_reason === 'max_tokens' ? 'La respuesta se cortó antes de terminar. Probá de nuevo.' : 'Branca no devolvió texto. Probá de nuevo.' }, 502)

  await supabase.from('ai_usage').insert({
    workspace_id: workspaceId,
    user_id: userId,
    kind: mode,
    input_tokens: data.usage?.input_tokens ?? 0,
    output_tokens: data.usage?.output_tokens ?? 0,
  })
  if (mode === 'resumen' && body.day) {
    await supabase.from('ai_briefings').upsert({ workspace_id: workspaceId, user_id: userId, day: body.day, body: text }, { onConflict: 'user_id,day' })
  }
  return json({ text })
})
