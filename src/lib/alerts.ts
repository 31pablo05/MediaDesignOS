/**
 * Avisos de la app: sonido y notificaciones del sistema.
 * Las preferencias se guardan por dispositivo (cada uno decide en su compu y en su celu).
 */

export interface AlertPrefs {
  sound: boolean
  system: boolean
}

const KEY = 'mdos-alerts'
const DEFAULTS: AlertPrefs = { sound: true, system: true }

export function getAlertPrefs(): AlertPrefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

export function setAlertPrefs(patch: Partial<AlertPrefs>) {
  const next = { ...getAlertPrefs(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  return next
}

// ---------------------------------------------------------------------
// Sonido: se genera con Web Audio (no hace falta ningún archivo)
// ---------------------------------------------------------------------

let ctx: AudioContext | null = null

function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  return ctx
}

/** Los navegadores solo dejan sonar después de un toque o clic: esto "despierta" el audio. */
export function unlockAudio() {
  const c = audio()
  if (c && c.state === 'suspended') c.resume().catch(() => {})
}

/** chat = dos notas cortas y suaves · alert = tres notas (pedidos, revisiones, cambios) */
export function playTone(kind: 'chat' | 'alert' = 'chat') {
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') c.resume().catch(() => {})
  const notes = kind === 'chat' ? [880, 1318.5] : [659.3, 880, 1174.7]
  const now = c.currentTime + 0.02
  notes.forEach((freq, i) => {
    const t = now + i * 0.11
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    osc.connect(gain).connect(c.destination)
    osc.start(t)
    osc.stop(t + 0.35)
  })
}

// ---------------------------------------------------------------------
// Notificaciones del sistema
// ---------------------------------------------------------------------

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window

export function notificationPermission(): NotificationPermission | 'unsupported' {
  return notificationsSupported() ? Notification.permission : 'unsupported'
}

export async function requestNotifications(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  return await Notification.requestPermission()
}

let registration: ServiceWorkerRegistration | null = null

export function registerServiceWorker(onOpen: (url: string) => void) {
  if (!('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('/sw.js')
    .then((reg) => (registration = reg))
    .catch(() => {})
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'open' && typeof e.data.url === 'string') onOpen(e.data.url)
  })
}

export async function showSystemNotification(title: string, body: string, url: string, tag: string) {
  if (notificationPermission() !== 'granted') return
  const options: NotificationOptions = { body, tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { url } }
  try {
    // En Android y en la app instalada solo funciona a través del service worker
    const reg = registration ?? (await navigator.serviceWorker?.getRegistration())
    if (reg) return await reg.showNotification(title, options)
    const n = new Notification(title, options)
    n.onclick = () => {
      window.focus()
      window.dispatchEvent(new CustomEvent('mdos-open', { detail: url }))
      n.close()
    }
  } catch {
    /* el navegador no lo permite: queda el sonido y el contador */
  }
}
