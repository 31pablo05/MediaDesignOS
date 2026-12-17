import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../data/api'
import { buildCanalContext, matchClient, parseSuggestions, type CanalSuggestion } from '../../lib/canalScan'
import { buildTips, dismissTip, type Tip } from '../../lib/coach'
import { shortDate, today } from '../../lib/dates'
import { IDEA_COLORS } from '../../lib/labels'
import { mascotSay, mascotThinking, useMascotPrefs } from '../../lib/mascot'
import { buildReminders } from '../../lib/reminders'
import type { EventType } from '../../lib/types'
import { openEventForm } from '../../pages/Calendario'
import { errorText, useApp } from '../../state/store'
import { PETS } from '../mascot/Pets'
import { Button, Card, CardHeader, Icon } from '../ui'

// ---------------------------------------------------------------------
// "Se viene": lo de hoy y mañana (Inicio)
// ---------------------------------------------------------------------

const KIND_ICON = { evento: 'calendar', entrega: 'clock', publicacion: 'megaphone', cobro: 'money' } as const

export function UpcomingCard() {
  const { db, me, clientName } = useApp()
  const reminders = useMemo(() => buildReminders(db, me, clientName), [db, me, clientName])
  if (reminders.length === 0) return null
  return (
    <Card className="border-amber-200">
      <CardHeader title="Se viene" icon="bell" count={reminders.length} action={<Link to="/calendario" className="text-sm font-medium text-[#18375d] hover:underline">Calendario →</Link>} />
      <ul className="divide-y divide-slate-100">
        {reminders.map((r) => (
          <li key={r.key}>
            <Link to={r.to} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50">
              <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${r.when === 'hoy' || r.when === 'vencido' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-600'}`}>
                <Icon name={KIND_ICON[r.kind]} size={16} />
              </span>
              <span className="min-w-0 flex-1 text-sm text-slate-700">
                <span className={`mr-1.5 text-[11px] font-bold uppercase tracking-wide ${r.when === 'hoy' || r.when === 'vencido' ? 'text-rose-600' : 'text-amber-600'}`}>{r.when === 'pronto' ? 'en unos días' : r.when}</span>
                {r.text}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// ---------------------------------------------------------------------
// Sugerencias del compañero: tips de la app + lo que se habló en el Canal
// ---------------------------------------------------------------------

interface ScanCache {
  day: string
  /** Último mensaje que se miró: si no hay nuevos, no se vuelve a gastar IA */
  lastMsg: string
  items: CanalSuggestion[]
}

const scanKey = (userId: string) => `mdos-canal-scan-${userId}`
const readScan = (userId: string): ScanCache | null => {
  try {
    return JSON.parse(localStorage.getItem(scanKey(userId)) ?? 'null')
  } catch {
    return null
  }
}
const writeScan = (userId: string, c: ScanCache) => {
  try {
    localStorage.setItem(scanKey(userId), JSON.stringify(c))
  } catch {
    /* ignore */
  }
}

const TIPO_LABEL = { tarea: 'Tarea', evento: 'Calendario', idea: 'Idea' } as const
const TIPO_TONE = { tarea: 'bg-cyan-50 text-cyan-700', evento: 'bg-fuchsia-50 text-fuchsia-700', idea: 'bg-amber-50 text-amber-700' } as const

function guessEventType(text: string): EventType {
  if (/grab|foto|video|sesi[oó]n|filma/i.test(text)) return 'grabacion'
  if (/reuni|llamad|meet|zoom/i.test(text)) return 'reunion'
  if (/visita|pasar por|ir a/i.test(text)) return 'visita'
  return 'otro'
}

export function CoachCard() {
  const { db, me, members, userId, workspaceId, openTask, newTask, actions, toast } = useApp()
  const { pet } = useMascotPrefs()
  const petName = PETS.find((p) => p.id === pet)?.name ?? 'Monitorcito'
  const [hidden, setHidden] = useState<string[]>([])
  const tips = useMemo(() => buildTips(db, me).filter((t) => !hidden.includes(t.id)), [db, me, hidden])
  const [scan, setScan] = useState<ScanCache | null>(() => readScan(userId))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const lastMsg = useMemo(() => db.messages.reduce((acc, m) => (m.created_at > acc ? m.created_at : acc), ''), [db.messages])

  // Una sola revisión del Canal a la vez: si la automática y el clic coinciden, no se pide dos veces a la IA
  const scanning = useRef(false)

  const runScan = useCallback(
    async (manual: boolean) => {
      if (scanning.current) return
      const { text, count } = buildCanalContext(
        db,
        members,
        db.clients.filter((c) => c.status === 'activo').map((c) => c.name),
      )
      if (count === 0) {
        const empty = { day: today(), lastMsg, items: [] }
        writeScan(userId, empty)
        setScan(empty)
        if (manual) toast('No hubo mensajes en el Canal en los últimos días')
        return
      }
      scanning.current = true
      setBusy(true)
      setError('')
      mascotThinking(true)
      try {
        const raw = await api.askAssistant({ mode: 'canal', workspace_id: workspaceId, context: text })
        const items = parseSuggestions(raw)
        const next = { day: today(), lastMsg, items }
        writeScan(userId, next)
        setScan(next)
        if (items.length > 0) {
          const first = items[0]
          mascotSay({
            text: `Vi en el Canal que hablaron de “${first.titulo}”${first.fecha ? ` (${shortDate(first.fecha).toLowerCase()})` : ''} y no está anotado. ¿Lo agendo?`,
            to: '/',
            mood: 'talk',
            seconds: 12,
          })
        } else if (manual) toast('Revisé el Canal: está todo anotado')
      } catch (e) {
        setError(errorText(e))
      } finally {
        scanning.current = false
        setBusy(false)
        mascotThinking(false)
      }
    },
    [db, members, lastMsg, userId, workspaceId, toast],
  )

  // El temporizador usa siempre la versión más nueva (datos actualizados al momento de leer)
  const runScanRef = useRef(runScan)
  runScanRef.current = runScan
  const lastMsgRef = useRef(lastMsg)
  lastMsgRef.current = lastMsg

  // Una vez por día, y solo si hubo mensajes nuevos desde la última revisión
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (scanning.current) return
      const cached = readScan(userId)
      if (cached && (cached.day === today() || cached.lastMsg === lastMsgRef.current)) return
      runScanRef.current(false)
    }, 30000) // después del resumen del día y los recordatorios
    return () => clearTimeout(id)
  }, [userId])

  const removeItem = (s: CanalSuggestion) => {
    if (!scan) return
    const next = { ...scan, items: scan.items.filter((x) => x !== s) }
    writeScan(userId, next)
    setScan(next)
  }

  const accept = async (s: CanalSuggestion) => {
    const clientId = matchClient(db.clients, s.cliente)
    const notes = [s.detalle, s.cita ? `Del Canal: “${s.cita}”` : ''].filter(Boolean).join('\n')
    try {
      if (s.tipo === 'tarea') {
        newTask({ title: s.titulo, description: notes || null, due_date: s.fecha ?? null, client_id: clientId })
      } else if (s.tipo === 'evento') {
        const day = s.fecha ?? today()
        const starts = new Date(`${day}T${s.hora ?? '10:00'}:00`)
        const ev = await actions.createEvent({ title: s.titulo, type: guessEventType(`${s.titulo} ${s.detalle ?? ''}`), client_id: clientId, project_id: null, starts_at: starts.toISOString(), ends_at: null, notes: notes || null })
        toast('Agendado en el calendario: revisá día y hora')
        openEventForm({ event: ev })
      } else {
        await actions.createIdea({ title: s.titulo, content: notes || null, color: IDEA_COLORS[0], position_x: 40 + Math.round(Math.random() * 700), position_y: 40 + Math.round(Math.random() * 400) })
        toast('Idea anotada en el pizarrón')
      }
      removeItem(s)
    } catch (e) {
      toast(errorText(e), 'error')
    }
  }

  const dismiss = (t: Tip) => {
    dismissTip(t.id)
    setHidden((h) => [...h, t.id])
  }

  const items = scan?.items ?? []
  const nothing = tips.length === 0 && items.length === 0

  return (
    <Card>
      <CardHeader
        title={`Sugerencias de ${petName}`}
        icon="sparkles"
        count={tips.length + items.length}
        action={
          <button onClick={() => runScan(true)} disabled={busy} className="text-sm font-medium text-[#18375d] hover:underline disabled:opacity-50" title="Buscar en el Canal cosas que se hablaron y no se anotaron">
            {busy ? 'Leyendo el Canal…' : 'Revisar el Canal'}
          </button>
        }
      />
      {nothing && !busy && <p className="px-5 py-4 text-sm text-slate-500">Todo en orden: no hay tareas olvidadas ni pendientes del Canal sin anotar.</p>}
      {error && <p className="px-5 pt-3 text-sm text-rose-600">No pude revisar el Canal: {error}</p>}
      <ul className="divide-y divide-slate-100">
        {items.map((s, i) => (
          <li key={`s${i}-${s.titulo}`} className="px-5 py-3">
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TIPO_TONE[s.tipo]}`}>{TIPO_LABEL[s.tipo]}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-800">
                  {s.titulo}
                  {s.fecha && (
                    <span className="ml-1.5 text-xs font-normal text-slate-500">
                      · {shortDate(s.fecha)}
                      {s.hora ? ` ${s.hora}` : ''}
                    </span>
                  )}
                </p>
                {s.detalle && <p className="text-xs text-slate-500">{s.detalle}</p>}
                {s.cita && <p className="mt-1 border-l-2 border-slate-200 pl-2 text-xs italic text-slate-400">“{s.cita}”</p>}
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => accept(s)}>
                    {s.tipo === 'evento' ? 'Agendar' : 'Anotar'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => removeItem(s)}>
                    No hace falta
                  </Button>
                </div>
              </div>
            </div>
          </li>
        ))}
        {tips.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <Icon name="bulb" size={16} className="shrink-0 text-amber-500" />
            <p className="min-w-0 flex-1 text-sm text-slate-700">{t.text}</p>
            <div className="flex gap-1.5">
              {t.taskId ? (
                <Button size="sm" variant="secondary" onClick={() => openTask(t.taskId!)}>
                  {t.cta ?? 'Abrir'}
                </Button>
              ) : t.to ? (
                <Link to={t.to} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200">
                  {t.cta ?? 'Ir'}
                </Link>
              ) : null}
              <button onClick={() => dismiss(t)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" title="Ocultar por una semana" aria-label="Ocultar">
                <Icon name="x" size={14} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
