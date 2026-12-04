import { useState } from 'react'
import { BrandMonitor } from '../components/ui'
import { api } from '../data/api'
import { DEMO_MEMBERS } from '../data/demoSeed'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await api.signIn(email.trim(), password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="theme-fixed relative grid min-h-dvh place-items-center overflow-hidden bg-[#0b1626] px-4 py-10">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-cyan-400/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-fuchsia-500/20 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMonitor className="h-40 w-auto drop-shadow-[0_18px_40px_rgba(0,0,0,0.55)] sm:h-48" />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white">
            MediaDesign <span className="text-cyan-300">OS</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">Estudio Digital Integral · sistema interno</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          {api.mode === 'demo' ? (
            <>
              <p className="mb-1 inline-flex rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">MODO DEMO</p>
              <h2 className="mb-1 text-lg font-bold text-slate-900">¿Quién entra?</h2>
              <p className="mb-5 text-sm text-slate-500">
                Datos de ejemplo guardados en este navegador. Abrí otra pestaña y entrá con el otro usuario para ver cómo se sincronizan.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {DEMO_MEMBERS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => api.signInDemo(m.id)}
                    className="group flex flex-col items-center gap-3 rounded-2xl border border-slate-200 p-5 transition hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-lg"
                  >
                    <span className={`grid h-16 w-16 place-items-center rounded-full text-2xl font-bold text-white ${m.name === 'Yamila' ? 'bg-[#ff00ff]' : 'bg-[#18375d]'}`}>
                      {m.name[0]}
                    </span>
                    <span className="font-semibold text-slate-800">{m.name}</span>
                  </button>
                ))}
              </div>
              <p className="mt-5 text-xs text-slate-400">Para usar la base real, completá el archivo .env con los datos de Supabase (ver README).</p>
            </>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Iniciar sesión</h2>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Email</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Contraseña</span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100"
                />
              </label>
              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
              <button
                disabled={loading}
                className="w-full rounded-lg bg-[#18375d] py-2.5 text-sm font-semibold text-white transition hover:bg-[#214a7a] disabled:opacity-60"
              >
                {loading ? 'Entrando…' : 'Entrar'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
