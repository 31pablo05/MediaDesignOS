import { useEffect, useState } from 'react'
import { api, ApiError, type PublicReview } from '../data/api'
import { relativeTime } from '../lib/dates'
import { LogoMark } from '../components/ui'

/**
 * Página pública para el cliente: ve la pieza y la aprueba o pide cambios.
 * No necesita cuenta: entra con el link secreto que le mandan por WhatsApp.
 */
export default function AprobarCliente({ token }: { token: string }) {
  const [review, setReview] = useState<PublicReview | null>(null)
  const [error, setError] = useState<{ text: string; status: number } | null>(null)
  const [mode, setMode] = useState<'idle' | 'cambios'>('idle')
  const [name, setName] = useState(() => localStorage.getItem('mdos-cliente-nombre') ?? '')
  const [comment, setComment] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  useEffect(() => {
    document.title = 'Revisión — MediaDesign'
    api
      .clientReviewGet(token)
      .then(setReview)
      .catch((e: unknown) => setError({ text: e instanceof Error ? e.message : 'No se pudo abrir el link.', status: e instanceof ApiError ? e.status : 0 }))
  }, [token])

  const answer = async (decision: 'aprobado' | 'cambios') => {
    if (decision === 'cambios' && !comment.trim()) return
    setSending(true)
    setSendError('')
    try {
      try {
        localStorage.setItem('mdos-cliente-nombre', name.trim())
      } catch {
        /* ignore */
      }
      setReview(await api.clientReviewAnswer(token, decision, comment.trim(), name.trim()))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setSendError(e instanceof Error ? e.message : 'No se pudo enviar. Probá de nuevo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#f3f6fa] text-slate-800">
      <header className="bg-[#0b1626] px-5 py-4 text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <LogoMark size={32} />
          <div className="leading-tight">
            <p className="text-[16px] font-bold">MediaDesign</p>
            <p className="text-[11px] text-slate-400">Estudio Digital Integral</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
        {!review && !error && <p className="py-20 text-center text-slate-500">Cargando…</p>}

        {error && (
          <div className="mt-10 rounded-2xl bg-white p-8 text-center shadow-sm">
            <p className="text-4xl">{error.status === 410 ? '⏰' : '🔗'}</p>
            <h1 className="mt-3 text-xl font-bold text-slate-900">{error.status === 410 ? 'Este link venció' : error.status === 404 ? 'Este link no existe' : 'No se pudo abrir'}</h1>
            <p className="mt-2 text-slate-600">{error.status === 410 || error.status === 404 ? 'Pedile a MediaDesign que te mande uno nuevo.' : error.text}</p>
          </div>
        )}

        {review && (
          <>
            <p className="text-sm font-semibold uppercase tracking-wide text-cyan-700">{review.client_name ?? 'Revisión'}</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{review.task_title}</h1>
            <p className="mt-1 text-sm text-slate-500">Versión {review.version}</p>

            {review.status !== 'pendiente' && (
              <div className={`mt-5 rounded-2xl p-5 ${review.status === 'aprobado' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
                <p className="text-lg font-bold">{review.status === 'aprobado' ? '✅ ¡Aprobado! Gracias.' : '↩ Recibimos tus cambios. ¡Gracias!'}</p>
                <p className="mt-1 text-sm">
                  {review.status === 'aprobado' ? 'Ya le avisamos al equipo.' : 'El equipo ya está avisado y te va a mandar la versión nueva.'}
                  {review.responded_at && ` Respondido ${relativeTime(review.responded_at).toLowerCase()}${review.client_answer_name ? ` por ${review.client_answer_name}` : ''}.`}
                </p>
                {review.comment && <p className="mt-2 whitespace-pre-wrap text-sm italic">“{review.comment}”</p>}
              </div>
            )}

            {review.status === 'pendiente' && review.expired && (
              <div className="mt-5 rounded-2xl bg-white p-5 text-slate-700 shadow-sm">⏰ Este link venció. Pedile a MediaDesign que te mande uno nuevo.</div>
            )}

            <div className="mt-6 space-y-4">
              {review.files.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 shadow-sm">Esta revisión no tiene imágenes ni videos adjuntos.</p>}
              {review.files.map((f, i) =>
                f.kind === 'video' ? (
                  <video key={i} src={f.url} poster={f.thumb ?? undefined} controls playsInline className="mx-auto max-h-[80vh] w-full rounded-2xl bg-black shadow-sm" />
                ) : (
                  <a key={i} href={f.url} target="_blank" rel="noreferrer" className="block">
                    <img src={f.url} alt={f.name ?? `Pieza ${i + 1}`} className="mx-auto max-h-[85vh] w-auto rounded-2xl bg-white object-contain shadow-sm" />
                  </a>
                ),
              )}
            </div>

            {review.status === 'pendiente' && !review.expired && (
              <div className="sticky bottom-0 mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:p-5">
                <label className="block text-sm text-slate-600">
                  Tu nombre (opcional)
                  <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:border-[#18375d]" placeholder="Así sabemos quién aprobó" />
                </label>
                {mode === 'cambios' && (
                  <label className="mt-3 block text-sm text-slate-600">
                    ¿Qué te gustaría cambiar? *
                    <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4} autoFocus className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900 outline-none focus:border-[#18375d]" placeholder="Ej.: cambiar el texto del final, usar otra foto…" />
                  </label>
                )}
                {sendError && <p className="mt-2 text-sm text-rose-600">{sendError}</p>}
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {mode === 'idle' ? (
                    <>
                      <button disabled={sending} onClick={() => answer('aprobado')} className="rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
                        {sending ? 'Enviando…' : '✅ Aprobar'}
                      </button>
                      <button disabled={sending} onClick={() => setMode('cambios')} className="rounded-xl bg-slate-100 px-4 py-3 font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-60">
                        ↩ Pedir cambios
                      </button>
                    </>
                  ) : (
                    <>
                      <button disabled={sending || !comment.trim()} onClick={() => answer('cambios')} className="rounded-xl bg-[#18375d] px-4 py-3 font-semibold text-white hover:bg-[#214a7a] disabled:opacity-50">
                        {sending ? 'Enviando…' : 'Enviar cambios'}
                      </button>
                      <button disabled={sending} onClick={() => setMode('idle')} className="rounded-xl px-4 py-3 font-medium text-slate-600 hover:bg-slate-100">
                        Volver
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
