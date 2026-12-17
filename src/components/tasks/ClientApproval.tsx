import { useState } from 'react'
import { relativeTime, shortDate, toISODate } from '../../lib/dates'
import type { ClientReview, Task } from '../../lib/types'
import { useApp } from '../../state/store'
import { Badge, Button, Icon } from '../ui'

export const clientLinkUrl = (r: ClientReview) => `${window.location.origin}/aprobar/${r.token}`
const isActive = (r: ClientReview) => r.status === 'pendiente' && new Date(r.expires_at).getTime() > Date.now()

/**
 * Aprobación del cliente: un link secreto (sin cuenta) donde el cliente ve las piezas
 * de esta versión y toca Aprobar o Pedir cambios. La respuesta queda en la tarea.
 */
export function ClientApprovalPanel({ task }: { task: Task }) {
  const { db, actions, member, toast } = useApp()
  const [busy, setBusy] = useState(false)
  const reviews = db.client_reviews.filter((r) => r.task_id === task.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  if (task.stage !== 'aprobado' && reviews.length === 0) return null

  const client = db.clients.find((c) => c.id === task.client_id)
  const current = reviews.find((r) => r.version === task.current_version && isActive(r))
  const answered = reviews.find((r) => r.version === task.current_version && r.status !== 'pendiente')
  const pieces = db.task_files.filter((f) => f.task_id === task.id && f.version === task.current_version).length

  const copy = async (r: ClientReview) => {
    try {
      await navigator.clipboard.writeText(clientLinkUrl(r))
      toast('Link copiado: pegalo en el WhatsApp del cliente')
    } catch {
      prompt('Copiá el link:', clientLinkUrl(r))
    }
  }
  const whatsapp = (r: ClientReview) => {
    const hola = client?.contact_name ? `¡Hola ${client.contact_name.split(' ')[0]}!` : '¡Hola!'
    const text = `${hola} Te paso "${task.title}" para que lo revises. Desde este link lo podés aprobar o pedirnos cambios: ${clientLinkUrl(r)}`
    const phone = client?.phone?.replace(/\D/g, '') ?? ''
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
  }
  const create = async () => {
    setBusy(true)
    try {
      const r = await actions.createClientLink(task)
      await copy(r)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-cyan-200 bg-cyan-50/40 p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Icon name="users" size={16} className="text-cyan-700" /> Aprobación del cliente
      </h3>

      {task.stage === 'aprobado' && !current && !answered && (
        <div className="space-y-2">
          <p className="text-sm text-slate-600">
            Generá un link para que {client?.name ?? 'el cliente'} vea la versión {task.current_version} y la apruebe o pida cambios, sin crear cuenta. Vence en 14 días.
          </p>
          {pieces === 0 && <p className="text-xs text-amber-700">Esta versión no tiene piezas subidas: el cliente solo va a ver el título. Subí la imagen o el video arriba.</p>}
          <Button size="sm" onClick={create} disabled={busy}>
            <Icon name="link" size={14} /> {busy ? 'Generando…' : 'Generar link para el cliente'}
          </Button>
        </div>
      )}

      {current && (
        <div className="space-y-2">
          <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
            <Badge className="bg-amber-100 text-amber-800">Esperando al cliente</Badge>
            <span className="text-xs text-slate-500">
              v{current.version} · enviado {relativeTime(current.created_at).toLowerCase()} · vence {shortDate(toISODate(new Date(current.expires_at)))}
            </span>
          </p>
          <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
            <code className="min-w-0 flex-1 truncate text-xs text-slate-500">{clientLinkUrl(current)}</code>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => copy(current)}>
              <Icon name="link" size={14} /> Copiar link
            </Button>
            <Button size="sm" variant="secondary" onClick={() => whatsapp(current)}>
              <Icon name="phone" size={14} /> Mandar por WhatsApp
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.open(clientLinkUrl(current), '_blank', 'noopener')}>
              <Icon name="eye" size={14} /> Ver como el cliente
            </Button>
            <Button size="sm" variant="ghost" onClick={() => confirm('¿Anular este link? El cliente ya no va a poder abrirlo.') && actions.revokeClientLink(current)}>
              Anular
            </Button>
          </div>
        </div>
      )}

      {reviews.some((r) => r.status !== 'pendiente') && (
        <ul className={`space-y-2 ${current || task.stage === 'aprobado' ? 'mt-3 border-t border-cyan-100 pt-3' : ''}`}>
          {reviews
            .filter((r) => r.status !== 'pendiente')
            .map((r) => (
              <li key={r.id} className={`rounded-xl px-3 py-2 text-sm ${r.status === 'aprobado' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
                <b>{r.status === 'aprobado' ? '✅ Aprobó' : '↩ Pidió cambios'}</b> {r.client_name ? `(${r.client_name})` : 'el cliente'} · v{r.version}
                <span className="text-xs opacity-70"> · {r.responded_at ? relativeTime(r.responded_at).toLowerCase() : ''}</span>
                {r.comment && <p className="mt-0.5 whitespace-pre-wrap">“{r.comment}”</p>}
              </li>
            ))}
        </ul>
      )}
      {reviews.length > 0 && <p className="mt-2 text-[11px] text-slate-400">Links generados: {reviews.length} · el último por {member(reviews[0].created_by)?.name ?? '—'}</p>}
    </section>
  )
}
