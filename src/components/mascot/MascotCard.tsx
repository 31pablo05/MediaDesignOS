import { setMascotPrefs, useMascotPrefs } from '../../lib/mascot'
import { Card, CardHeader } from '../ui'
import { PetArt, PETS } from './Pets'

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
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

/** Configuración: elegir el compañero del asistente */
export function MascotCard() {
  const prefs = useMascotPrefs()
  return (
    <Card>
      <CardHeader title="Tu compañero" icon="sparkles" />
      <div className="p-5">
        <p className="mb-4 text-sm text-slate-600">
          Le pone cara al asistente: vive abajo a la derecha (o donde lo arrastres), te avisa lo nuevo y te cuenta lo importante del día. Tocalo para preguntarle algo; doble clic para hacerle mimos.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {PETS.map((p) => {
            const active = prefs.pet === p.id
            return (
              <button
                key={p.id}
                onClick={() => setMascotPrefs({ pet: p.id, visible: true })}
                className={`flex flex-col items-center rounded-2xl border p-4 text-center transition ${active ? 'border-cyan-400 bg-cyan-50 ring-2 ring-cyan-100' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <span
                  className={`theme-fixed mb-3 grid h-32 w-36 place-items-center rounded-2xl p-2 ${p.id === 'monitorcito' ? 'bg-[#0d1a2d]' : 'bg-gradient-to-b from-[#eef5fa] to-[#cfe2ee]'}`}
                >
                  <span className="block h-28 w-32">
                    <PetArt pet={p.id} mood={active ? 'happy' : 'idle'} />
                  </span>
                </span>
                <span className="font-semibold text-slate-900">{p.name}</span>
                <span className="mt-1 text-xs leading-snug text-slate-500">{p.blurb}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="divide-y divide-slate-100 border-t border-slate-100">
        <div className="flex items-center gap-4 px-5 py-3.5">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-800">Mostrarlo en pantalla</p>
            <p className="text-xs text-slate-500">Si lo escondés, el asistente sigue funcionando desde el botón ✨ de arriba.</p>
          </div>
          <Toggle on={prefs.visible} onChange={(v) => setMascotPrefs({ visible: v })} label="Mostrar compañero" />
        </div>
        <div className="flex items-center gap-4 px-5 py-3.5">
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-800">Lugar en pantalla</p>
            <p className="text-xs text-slate-500">
              {prefs.pos ? 'Lo moviste a otro lugar. Podés volver a ponerlo en la esquina.' : 'Arrastralo con el mouse (o el dedo) a donde te quede más cómodo y se queda ahí.'}
            </p>
          </div>
          {prefs.pos && (
            <button onClick={() => setMascotPrefs({ pos: null })} className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Volver a la esquina
            </button>
          )}
        </div>
        {prefs.pet === 'monitorcito' && (
          <div className="flex items-center gap-4 px-5 py-3.5">
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-800">Que pasee</p>
              <p className="text-xs text-slate-500">De vez en cuando se da una vuelta por abajo de la pantalla (solo en la compu).</p>
            </div>
            <Toggle on={prefs.walk} onChange={(v) => setMascotPrefs({ walk: v })} label="Que pasee" />
          </div>
        )}
      </div>
    </Card>
  )
}
