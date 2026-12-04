/** Modo claro / oscuro. Se guarda por dispositivo. */
export type ThemeMode = 'light' | 'dark' | 'system'

const KEY = 'mdos-theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

export function getThemeMode(): ThemeMode {
  const v = localStorage.getItem(KEY)
  return v === 'dark' || v === 'system' ? v : 'light'
}

export const isDarkNow = (mode = getThemeMode()) => mode === 'dark' || (mode === 'system' && media().matches)

export function applyTheme(mode = getThemeMode()) {
  const dark = isDarkNow(mode)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0a111d' : '#0b1626')
}

export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    /* ignore */
  }
  applyTheme(mode)
  window.dispatchEvent(new Event('mdos-theme'))
}

/** Si está en "automático", sigue los cambios del sistema (por ej. el modo noche del celu). */
export function watchSystemTheme() {
  media().addEventListener('change', () => getThemeMode() === 'system' && applyTheme())
}
