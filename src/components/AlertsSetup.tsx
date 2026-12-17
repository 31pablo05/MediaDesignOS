import { useEffect, useState } from 'react'
import { currentSubscription, disablePush, enablePush, getPushChat, pushSupported, setPushChat } from '../lib/push'
import { errorText, useApp } from '../state/store'
import { getAlertPrefs, notificationPermission, playTone, requestNotifications, setAlertPrefs, showSystemNotification, unlockAudio } from '../lib/alerts'
import { Button, Card, CardHeader, Icon } from './ui'

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-cyan-500' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

/** Tarjeta de Configuración: sonido y notificaciones de este dispositivo. */
export function AlertsCard() {
  const [prefs, setPrefs] = useState(getAlertPrefs)
  const [perm, setPerm] = useState(notificationPermission)
  const update = (patch: Parameters<typeof setAlertPrefs>[0]) => setPrefs(setAlertPrefs(patch))

  const enable = async () => {
    const p = await requestNotifications()
    setPerm(p)
    if (p === 'granted') {
      update({ system: true })
      showSystemNotification('MediaDesign OS', 'Listo: los avisos te van a llegar así.', '/canal', 'mdos-prueba')
    }
  }

  return (
    <Card>
      <CardHeader title="Avisos en este dispositivo" icon="bell" />
      <div className="divide-y divide-slate-100">
        <div className="flex items-center gap-4 px-5 py-4">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-800">Sonido</p>
            <p className="text-xs text-slate-500">Suena cuando el otro escribe en el Canal o te llega un aviso (pedido de tarea, revisión, cambios).</p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              unlockAudio()
              playTone('chat')
              setTimeout(() => playTone('alert'), 600)
            }}
          >
            Probar
          </Button>
          <Switch on={prefs.sound} onChange={(v) => update({ sound: v })} label="Sonido" />
        </div>

        <div className="flex items-center gap-4 px-5 py-4">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-800">Notificaciones del sistema</p>
            <p className="text-xs text-slate-500">
              {perm === 'granted' && 'Aparece el cartelito de Windows o del celu aunque estés en otra pestaña o con la app minimizada.'}
              {perm === 'default' && 'Para enterarte de los mensajes aunque estés en otra pestaña o con la app minimizada.'}
              {perm === 'denied' && 'Las bloqueaste en este navegador. Tocá el candado al lado de la dirección → Notificaciones → Permitir, y recargá.'}
              {perm === 'unsupported' &&
                (isIOS()
                  ? 'En iPhone solo funcionan con la app instalada: Safari → Compartir → Agregar a inicio, y abrila desde ese ícono.'
                  : 'Este navegador no las permite.')}
            </p>
          </div>
          {perm === 'default' && (
            <Button size="sm" onClick={enable}>
              Activar
            </Button>
          )}
          {perm === 'granted' && <Switch on={prefs.system} onChange={(v) => update({ system: v })} label="Notificaciones del sistema" />}
        </div>
        <PushRow onPermission={setPerm} />
      </div>
      <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">
        Se configura en cada dispositivo por separado: activalo en la compu y en el celu.
      </p>
    </Card>
  )
}

/** Avisos con la app cerrada (Web Push): zumbidos, pedidos y revisiones llegan aunque la app no esté abierta. */
function PushRow({ onPermission }: { onPermission: (p: NotificationPermission) => void }) {
  const { mode, workspaceId, userId, toast } = useApp()
  const [on, setOn] = useState<boolean | null>(null)
  const [chat, setChat] = useState(getPushChat)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    currentSubscription().then((s) => setOn(!!s))
  }, [])

  const activate = async () => {
    setBusy(true)
    try {
      await enablePush(workspaceId, userId, chat)
      onPermission(Notification.permission)
      setOn(true)
      toast('Listo: los avisos te llegan aunque la app esté cerrada')
    } catch (e) {
      onPermission(Notification.permission)
      toast(`No se pudo activar: ${errorText(e)}`, 'error')
    } finally {
      setBusy(false)
    }
  }
  const deactivate = async () => {
    setBusy(true)
    await disablePush()
    setOn(false)
    setBusy(false)
  }

  const supported = pushSupported()
  return (
    <div className="px-5 py-4">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <p className="text-sm font-medium text-slate-800">Avisos con la app cerrada</p>
          <p className="text-xs text-slate-500">
            {mode === 'demo'
              ? 'Se activan cuando la app está conectada a Supabase (no en el modo demo).'
              : !supported
                ? isIOS()
                  ? 'En iPhone funciona con la app instalada: Safari → Compartir → Agregar a inicio, y abrila desde ese ícono.'
                  : 'Este navegador no los permite.'
                : on
                  ? 'Activo en este dispositivo: zumbidos, pedidos, revisiones y respuestas de clientes llegan aunque la app esté cerrada.'
                  : 'Para que el zumbido y los pedidos te lleguen al celu aunque la app esté cerrada o el teléfono bloqueado.'}
          </p>
        </div>
        {mode === 'supabase' && supported && on !== null && (on ? (
          <Button size="sm" variant="ghost" onClick={deactivate} disabled={busy}>
            Desactivar
          </Button>
        ) : (
          <Button size="sm" onClick={activate} disabled={busy}>
            {busy ? 'Activando…' : 'Activar'}
          </Button>
        ))}
      </div>
      {on && (
        <div className="mt-3 flex items-center gap-4 rounded-xl bg-slate-50 px-3 py-2.5">
          <p className="flex-1 text-xs text-slate-600">También los mensajes comunes del Canal (los zumbidos llegan siempre)</p>
          <Switch
            on={chat}
            label="También los mensajes del Canal"
            onChange={(v) => {
              setChat(v)
              setPushChat(workspaceId, userId, v).catch(() => {})
            }}
          />
        </div>
      )}
    </div>
  )
}

/** Franja en el Canal para activar las notificaciones si todavía no se pidieron. */
export function AlertsBanner() {
  const [perm, setPerm] = useState(notificationPermission)
  if (perm !== 'default') return null
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-sm text-cyan-900">
      <Icon name="bell" size={16} />
      <span className="flex-1">Activá las notificaciones para enterarte de los mensajes aunque estés en otra pestaña.</span>
      <Button
        size="sm"
        onClick={async () => {
          const p = await requestNotifications()
          setPerm(p)
          if (p === 'granted') setAlertPrefs({ system: true })
        }}
      >
        Activar
      </Button>
    </div>
  )
}
