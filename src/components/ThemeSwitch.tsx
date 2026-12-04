import { useEffect, useState } from 'react'
import { getThemeMode, isDarkNow, setThemeMode, type ThemeMode } from '../lib/theme'
import { Card, CardHeader, Icon } from './ui'

function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>(getThemeMode)
  useEffect(() => {
    const sync = () => setMode(getThemeMode())
    window.addEventListener('mdos-theme', sync)
    return () => window.removeEventListener('mdos-theme', sync)
  }, [])
  return mode
}

/** Botón de la barra superior: cambia entre claro y oscuro con un toque. */
export function ThemeToggle() {
  const mode = useThemeMode()
  const dark = isDarkNow(mode)
  return (
    <button
      onClick={() => setThemeMode(dark ? 'light' : 'dark')}
      className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 sm:p-2.5"
      aria-label={dark ? 'Pasar a modo claro' : 'Pasar a modo oscuro'}
      title={dark ? 'Modo claro' : 'Modo oscuro'}
    >
      <Icon name={dark ? 'sun' : 'moon'} size={19} />
    </button>
  )
}

const OPTIONS: { value: ThemeMode; label: string; icon: string; hint: string }[] = [
  { value: 'light', label: 'Claro', icon: 'sun', hint: 'Fondo blanco' },
  { value: 'dark', label: 'Oscuro', icon: 'moon', hint: 'Cansa menos la vista' },
  { value: 'system', label: 'Automático', icon: 'settings', hint: 'Igual que la compu o el celu' },
]

/** Tarjeta de Configuración. */
export function ThemeCard() {
  const mode = useThemeMode()
  return (
    <Card>
      <CardHeader title="Apariencia" icon={isDarkNow(mode) ? 'moon' : 'sun'} />
      <div className="grid gap-2 p-5 sm:grid-cols-3">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            onClick={() => setThemeMode(o.value)}
            className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
              mode === o.value ? 'border-cyan-400 bg-cyan-50 ring-2 ring-cyan-100' : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${mode === o.value ? 'bg-cyan-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
              <Icon name={o.icon} size={18} />
            </span>
            <span>
              <span className="block text-sm font-medium text-slate-800">{o.label}</span>
              <span className="block text-xs text-slate-500">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">Se guarda en cada dispositivo: cada uno elige el suyo. También se cambia rápido con el botón de la luna, arriba a la derecha.</p>
    </Card>
  )
}
