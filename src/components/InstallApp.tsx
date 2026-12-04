import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../lib/install'
import { Button, Card, CardHeader, Icon, Modal } from './ui'

function useInstallState() {
  const [, force] = useState(0)
  useEffect(() => onInstallChange(() => force((n) => n + 1)), [])
  return { installed: isStandalone(), canPrompt: canPromptInstall(), ios: isIOS() }
}

function IOSSteps() {
  return (
    <ol className="space-y-3 text-sm text-slate-700">
      <li className="flex gap-3">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-bold text-cyan-800">1</span>
        <span>
          Abrí <b>mediadesign-os.vercel.app</b> en <b>Safari</b> (en Chrome de iPhone no aparece la opción).
        </span>
      </li>
      <li className="flex gap-3">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-bold text-cyan-800">2</span>
        <span>
          Tocá el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba, abajo en el centro).
        </span>
      </li>
      <li className="flex gap-3">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-bold text-cyan-800">3</span>
        <span>
          Bajá y elegí <b>Agregar a inicio</b> → <b>Agregar</b>.
        </span>
      </li>
      <li className="flex gap-3">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-bold text-cyan-800">4</span>
        <span>Abrila siempre desde el ícono nuevo: así funciona como app y te llegan las notificaciones.</span>
      </li>
    </ol>
  )
}

/** Botón del menú lateral: aparece solo si la app todavía no está instalada en este dispositivo. */
export function InstallAppButton() {
  const { installed, canPrompt, ios } = useInstallState()
  const [help, setHelp] = useState(false)
  if (installed || (!canPrompt && !ios)) return null
  return (
    <>
      <button
        onClick={() => (canPrompt ? promptInstall() : setHelp(true))}
        className="mx-1 mb-3 flex w-[calc(100%-0.5rem)] items-center gap-3 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-400/20"
      >
        <Icon name="download" size={17} /> Instalar la app
      </button>
      {/* el menú lateral se desliza con transform: el modal va al body para ocupar toda la pantalla */}
      {createPortal(
        <Modal open={help} onClose={() => setHelp(false)} title="Instalar en el iPhone" footer={<Button onClick={() => setHelp(false)}>Entendido</Button>}>
          <IOSSteps />
        </Modal>,
        document.body,
      )}
    </>
  )
}

/** Tarjeta de Configuración con el estado y los pasos para cada dispositivo. */
export function InstallAppCard() {
  const { installed, canPrompt } = useInstallState()
  return (
    <Card>
      <CardHeader title="Instalar la app" icon="download" />
      <div className="space-y-4 p-5">
        {installed ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700">
            <Icon name="check" size={16} /> Ya la estás usando instalada en este dispositivo.
          </p>
        ) : canPrompt ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm text-slate-600">Queda como un programa más: con su ícono, en su propia ventana y sin la barra del navegador.</p>
            <Button onClick={() => promptInstall()}>
              <Icon name="download" size={15} /> Instalar ahora
            </Button>
          </div>
        ) : (
          <p className="text-sm text-slate-600">Queda como un programa más: con su ícono, en su propia ventana y sin la barra del navegador. Seguí los pasos según el dispositivo:</p>
        )}
        {!installed && (
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="mb-2 text-sm font-semibold text-slate-800">💻 PC (Chrome o Edge)</p>
              <p className="text-sm text-slate-600">
                Tocá el ícono de instalar a la derecha de la barra de direcciones (un monitor con una flecha), o menú <b>⋮</b> → <b>Transmitir, guardar y compartir</b> → <b>Instalar página como app</b>. Queda en el menú Inicio y la podés anclar a la barra de tareas.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="mb-2 text-sm font-semibold text-slate-800">🤖 Android (Chrome)</p>
              <p className="text-sm text-slate-600">
                Menú <b>⋮</b> arriba a la derecha → <b>Agregar a la pantalla principal</b> → <b>Instalar</b>. Aparece en el cajón de apps como cualquier otra.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="mb-2 text-sm font-semibold text-slate-800">🍎 iPhone (Safari)</p>
              <IOSSteps />
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
