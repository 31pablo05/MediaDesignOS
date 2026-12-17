import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { trackVisit } from '../../lib/coach'
import { getAlertPrefs, playTone, showSystemNotification } from '../../lib/alerts'
import { mascotSay } from '../../lib/mascot'
import { buildReminders, markReminded, wasReminded } from '../../lib/reminders'
import { useApp } from '../../state/store'

const WHEN_TITLE = { hoy: 'Hoy', mañana: 'Mañana', pronto: 'En unos días', vencido: 'Cobro vencido' }
const CHECK_EVERY_MS = 10 * 60 * 1000

/**
 * Avisa una vez (por dispositivo) lo que se viene mañana y los eventos de hoy:
 * lo dice el compañero, suena y llega como notificación del sistema.
 * No dibuja nada: la lista completa está en la tarjeta "Se viene" de Inicio.
 */
export default function Reminders() {
  const { db, me, clientName } = useApp()
  const { pathname } = useLocation()
  // Qué secciones se usan (para que el compañero sugiera las olvidadas)
  useEffect(() => trackVisit(pathname), [pathname])
  // Se vuelve a mirar cada 10 minutos (por si pasa la medianoche con la app abierta)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), CHECK_EVERY_MS)
    const onVisible = () => document.visibilityState === 'visible' && setTick((n) => n + 1)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reminders = useMemo(() => buildReminders(db, me, clientName), [db, me, clientName, tick])

  useEffect(() => {
    const fresh = reminders.filter((r) => !wasReminded(r.key))
    if (fresh.length === 0) return
    // Se espera un poco para no pisar el saludo del compañero al abrir la app
    const timer = window.setTimeout(() => {
      const pending = fresh.filter((r) => !wasReminded(r.key))
      if (pending.length === 0) return
      markReminded(pending.map((r) => r.key))
      const first = pending[0]
      const more = pending.length - 1
      mascotSay({
        text: more > 0 ? `${first.text} Y ${more === 1 ? 'hay 1 cosa más' : `hay ${more} cosas más`} para ${pending.some((r) => r.when === 'mañana') ? 'mañana' : 'estos días'}.` : first.text,
        to: more > 0 ? '/' : first.to,
        mood: 'surprised',
        seconds: 14,
      })
      const prefs = getAlertPrefs()
      if (prefs.sound) playTone('alert')
      if (prefs.system) {
        pending.slice(0, 3).forEach((r, i) => showSystemNotification(WHEN_TITLE[r.when], r.text, r.to, `mdos-rec-${i}-${r.key}`))
      }
    }, 21000)
    return () => clearTimeout(timer)
  }, [reminders])

  return null
}
