import { useEffect, useRef } from 'react'
import { messagePreview } from '../../lib/messages'
import { mascotSay } from '../../lib/mascot'
import { chatOnScreen, useMiniChat } from '../../lib/miniChat'
import { useLocation, useNavigate } from 'react-router-dom'
import { buzzScreen, getAlertPrefs, playTone, registerServiceWorker, showSystemNotification, unlockAudio } from '../../lib/alerts'
import { useApp } from '../../state/store'
import { refreshPush } from '../../lib/push'

const APP_TITLE = 'MediaDesign OS'

/**
 * Escucha lo que llega en vivo y avisa: sonido, notificación del sistema
 * y el contador en la pestaña del navegador. No dibuja nada.
 */
export default function LiveAlerts() {
  const { db, userId, member, openTask, chatSeen, workspaceId } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  useMiniChat() // para recalcular el contador al abrir o achicar la ventanita
  const path = useRef(location.pathname)
  path.current = location.pathname
  const seenMessages = useRef<Set<string> | null>(null)
  const seenNotifications = useRef<Set<string> | null>(null)

  // Al tocar una notificación se abre el lugar indicado
  useEffect(() => {
    const open = (url: string) => navigate(url)
    registerServiceWorker(open)
    const onOpen = (e: Event) => open((e as CustomEvent<string>).detail)
    window.addEventListener('mdos-open', onOpen)
    // el audio se habilita con el primer toque o tecla
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('mdos-open', onOpen)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [navigate])

  // Si este dispositivo tiene activados los avisos con la app cerrada, se renueva la suscripción
  useEffect(() => {
    refreshPush(workspaceId, userId).catch(() => {})
  }, [workspaceId, userId])

  // /?tarea=<id> abre esa tarea (lo usan las notificaciones)
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('tarea')
    if (!id) return
    openTask(id)
    navigate(location.pathname, { replace: true })
  }, [location.search, location.pathname, navigate, openTask])

  // Mensajes nuevos del Canal
  useEffect(() => {
    if (!seenMessages.current) {
      seenMessages.current = new Set(db.messages.map((m) => m.id))
      return
    }
    const seen = seenMessages.current
    const fresh = db.messages.filter((m) => !seen.has(m.id))
    fresh.forEach((m) => seen.add(m.id))
    const incoming = fresh.filter((m) => m.author_id !== userId)
    if (incoming.length === 0) return
    const prefs = getAlertPrefs()
    // Zumbido: suena distinto, sacude la pantalla y avisa aunque el Canal esté abierto
    const buzz = [...incoming].reverse().find((m) => m.kind === 'buzz')
    if (buzz) {
      const who = member(buzz.author_id)?.name ?? 'Tu socio/a'
      if (prefs.sound) playTone('buzz')
      buzzScreen()
      mascotSay({ text: `🔔 ${who} te zumbó: “${buzz.body.slice(0, 90)}”`, to: '/canal', mood: 'surprised', seconds: 12 })
      if (prefs.system && document.visibilityState !== 'visible') showSystemNotification(`🔔 ${who} te mandó un zumbido`, buzz.body.slice(0, 180), '/canal', `mdos-zumbido-${buzz.id}`)
      return
    }
    if (prefs.sound) playTone('chat')
    {
      const last = incoming[incoming.length - 1]
      const who = member(last.author_id)?.name ?? 'Tu socio/a'
      if (!chatOnScreen(path.current)) mascotSay({ text: `${who} te escribió: “${messagePreview(last).slice(0, 90)}”`, to: '/canal', mood: 'surprised', seconds: 9 })
    }
    const watching = chatOnScreen(path.current) && document.visibilityState === 'visible'
    if (prefs.system && !watching) {
      const last = incoming[incoming.length - 1]
      const name = member(last.author_id)?.name ?? 'Tu socio/a'
      const body = incoming.length > 1 ? `${incoming.length} mensajes nuevos · ${messagePreview(last)}` : messagePreview(last)
      showSystemNotification(`${name} en el Canal`, body.slice(0, 180), '/canal', 'mdos-canal')
    }
  }, [db.messages, userId, member])

  // Avisos para mí: pedidos de tareas, revisiones, cambios, aprobaciones
  useEffect(() => {
    const mine = db.notifications.filter((n) => n.user_id === userId)
    if (!seenNotifications.current) {
      seenNotifications.current = new Set(mine.map((n) => n.id))
      return
    }
    const seen = seenNotifications.current
    const fresh = mine.filter((n) => !seen.has(n.id))
    fresh.forEach((n) => seen.add(n.id))
    const unread = fresh.filter((n) => !n.read_at)
    if (unread.length === 0) return
    const prefs = getAlertPrefs()
    const buzz = unread.some((n) => n.type === 'nudge')
    if (prefs.sound) playTone(buzz ? 'buzz' : 'alert')
    if (buzz) buzzScreen()
    {
      const last = unread[unread.length - 1]
      const url = last.entity_type === 'task' && last.entity_id ? `/?tarea=${last.entity_id}` : undefined
      mascotSay({ text: last.message, to: url, mood: /aprob/i.test(last.message) ? 'happy' : 'surprised', seconds: last.type === 'nudge' ? 14 : 10 })
    }
    if (prefs.system && document.visibilityState !== 'visible') {
      const last = unread[unread.length - 1]
      const url = last.entity_type === 'task' && last.entity_id ? `/?tarea=${last.entity_id}` : '/'
      showSystemNotification(last.type === 'nudge' ? '🔔 Zumbido — MediaDesign OS' : APP_TITLE, last.message, url, `mdos-aviso-${last.id}`)
    }
  }, [db.notifications, userId])

  // Contador en la pestaña: "(3) MediaDesign OS"
  const unreadChat = db.messages.filter((m) => m.author_id !== userId && m.created_at > chatSeen).length
  const unreadNotifs = db.notifications.filter((n) => n.user_id === userId && !n.read_at).length
  const total = (chatOnScreen(location.pathname) ? 0 : unreadChat) + unreadNotifs
  useEffect(() => {
    document.title = total > 0 ? `(${total}) ${APP_TITLE}` : APP_TITLE
  }, [total])

  return null
}
