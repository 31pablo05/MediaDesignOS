/**
 * Avisos con la app cerrada (Web Push).
 * Cada dispositivo se suscribe una vez: el navegador da una "dirección" de push
 * que se guarda en Supabase, y la función "avisos" manda ahí los zumbidos y pedidos.
 * En iPhone solo funciona con la app instalada (Safari → Compartir → Agregar a inicio).
 */
import { api } from '../data/api'

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function keyToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'))
  return reg.active ? reg : await navigator.serviceWorker.ready
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    return (await reg?.pushManager.getSubscription()) ?? null
  } catch {
    return null
  }
}

const CHAT_KEY = 'mdos-push-chat'
export const getPushChat = () => localStorage.getItem(CHAT_KEY) !== '0'

async function save(sub: PushSubscription, workspaceId: string, userId: string, chat: boolean) {
  const j = sub.toJSON()
  await api.savePushSubscription(workspaceId, userId, {
    endpoint: sub.endpoint,
    p256dh: j.keys?.p256dh ?? '',
    auth: j.keys?.auth ?? '',
    chat,
    user_agent: navigator.userAgent.slice(0, 200),
  })
}

/** Activa los avisos con la app cerrada en este dispositivo (pide permiso si hace falta). */
export async function enablePush(workspaceId: string, userId: string, chat = getPushChat()): Promise<void> {
  if (!pushSupported()) throw new Error('Este navegador no permite avisos con la app cerrada')
  const perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
  if (perm !== 'granted') throw new Error('No diste permiso para las notificaciones')
  const key = await api.pushPublicKey()
  const reg = await registration()
  let sub = await reg.pushManager.getSubscription()
  // Si la clave del servidor cambió, la suscripción vieja ya no sirve
  if (sub && sub.options.applicationServerKey) {
    const old = btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    if (old !== key.replace(/=+$/, '')) {
      await sub.unsubscribe().catch(() => {})
      sub = null
    }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) })
  await save(sub, workspaceId, userId, chat)
  localStorage.setItem(CHAT_KEY, chat ? '1' : '0')
}

/** Cambia si en este dispositivo llegan también los mensajes comunes del Canal. */
export async function setPushChat(workspaceId: string, userId: string, chat: boolean) {
  localStorage.setItem(CHAT_KEY, chat ? '1' : '0')
  const sub = await currentSubscription()
  if (sub) await save(sub, workspaceId, userId, chat)
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription()
  if (!sub) return
  await api.removePushSubscription(sub.endpoint).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}

/** Al abrir la app: si este dispositivo ya estaba suscripto, se vuelve a guardar (por si cambió de usuario o se renovó). */
export async function refreshPush(workspaceId: string, userId: string) {
  if (api.mode !== 'supabase' || Notification.permission !== 'granted') return
  const sub = await currentSubscription()
  if (sub) await save(sub, workspaceId, userId, getPushChat()).catch(() => {})
}
