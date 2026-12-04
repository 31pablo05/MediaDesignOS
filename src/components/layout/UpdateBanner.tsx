import { useEffect, useState } from 'react'
import { Icon } from '../ui'

/** Script principal con el que se cargó esta pestaña (cambia de nombre en cada versión publicada) */
const currentScript = () => document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.getAttribute('src') ?? null

/**
 * Avisa cuando se publicó una versión nueva en Vercel, para no quedarse con la vieja abierta todo el día.
 * Mira cada 5 minutos y cada vez que se vuelve a la pestaña.
 */
export default function UpdateBanner() {
  const [outdated, setOutdated] = useState(false)

  useEffect(() => {
    const mine = currentScript()
    if (!mine) return // en desarrollo no aplica
    sessionStorage.removeItem('mdos-chunk-reload')
    let last = 0
    const check = async () => {
      if (Date.now() - last < 60_000) return
      last = Date.now()
      try {
        const html = await (await fetch('/', { cache: 'no-store' })).text()
        const latest = html.match(/<script[^>]+type="module"[^>]+src="([^"]*\/assets\/[^"]+)"/)?.[1]
        if (latest && latest !== mine) setOutdated(true)
      } catch {
        /* sin conexión: se vuelve a probar después */
      }
    }
    const timer = window.setInterval(check, 5 * 60_000)
    const onVisible = () => !document.hidden && check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  if (!outdated) return null
  return (
    <div className="theme-fixed fixed inset-x-3 top-3 z-[70] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-cyan-400/30 bg-[#0b1626] px-4 py-3 text-sm text-white shadow-2xl sm:top-4">
      <Icon name="sparkles" size={18} className="shrink-0 text-cyan-300" />
      <span className="flex-1">Hay una versión nueva de MediaDesign OS.</span>
      <button onClick={() => window.location.reload()} className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-bold text-[#0b1626] hover:bg-cyan-300">
        Actualizar
      </button>
      <button onClick={() => setOutdated(false)} className="rounded-lg p-1 text-white/60 hover:text-white" aria-label="Después">
        <Icon name="x" size={15} />
      </button>
    </div>
  )
}
