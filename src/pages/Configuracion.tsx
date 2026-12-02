import { useState } from 'react'
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, PageHeader } from '../components/ui'
import { api } from '../data/api'
import { useApp } from '../state/store'

export default function Configuracion() {
  const { mode, members, online, resetDemo, me } = useApp()
  return (
    <div className="max-w-3xl">
      <PageHeader title="Configuración" icon="settings" />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Conexión" icon="link" />
          <div className="p-5">
            {mode === 'demo' ? (
              <>
                <Badge className="bg-amber-100 text-amber-800">Modo demo</Badge>
                <p className="mt-3 text-sm text-slate-600">
                  Los datos son de ejemplo y viven solo en este navegador. Para usarlo de verdad con Yamila, conectá Supabase siguiendo el README: creás el proyecto, corrés <code className="rounded bg-slate-100 px-1">supabase/schema.sql</code> y{' '}
                  <code className="rounded bg-slate-100 px-1">supabase/alta-equipo.sql</code>, y completás el archivo <code className="rounded bg-slate-100 px-1">.env</code>.
                </p>
                <Button
                  variant="secondary"
                  className="mt-4"
                  onClick={() => {
                    if (confirm('¿Volver a los datos de ejemplo? Se pierde lo que cargaste en el demo.')) resetDemo()
                  }}
                >
                  Reiniciar datos de ejemplo
                </Button>
              </>
            ) : (
              <>
                <Badge className="bg-emerald-100 text-emerald-700">Conectado a Supabase</Badge>
                <p className="mt-3 text-sm text-slate-600">Todo lo que cargan se guarda en la base compartida y se sincroniza en vivo entre sus computadoras y celulares.</p>
              </>
            )}
          </div>
        </Card>

        {mode === 'supabase' && <ChangePassword />}

        <Card>
          <CardHeader title="Equipo" icon="users" />
          <ul className="divide-y divide-slate-100">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar member={m} size={36} />
                <div className="flex-1">
                  <p className="font-medium text-slate-900">
                    {m.name} {m.id === me.id && <span className="text-xs text-slate-400">(vos)</span>}
                  </p>
                  <p className="text-xs text-slate-500">{m.role === 'admin' ? 'Admin — puede aprobar como excepción' : 'Integrante'}</p>
                </div>
                <Badge className={online.includes(m.id) ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}>{online.includes(m.id) ? 'En línea' : 'Desconectado'}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Reglas de uso" icon="check" />
          <ul className="list-disc space-y-2 py-4 pl-10 pr-5 text-sm text-slate-600">
            <li>El estado oficial de un trabajo es el que figura acá, no el de WhatsApp.</li>
            <li>Si un cliente pide algo por WhatsApp, se captura con Ctrl + K y queda en el Inbox.</li>
            <li>Quien hace una pieza la envía a revisión; aprueba o pide cambios el otro.</li>
            <li>Una vez por semana, 15 minutos en la Vista global: vencidas, bloqueadas, en revisión y próximos 7 días.</li>
            <li>No se guardan contraseñas ni archivos pesados: solo enlaces a Drive, Canva, CapCut o GitHub.</li>
          </ul>
        </Card>
      </div>
    </div>
  )
}

function ChangePassword() {
  const { toast } = useApp()
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [saving, setSaving] = useState(false)
  const error = pw && pw.length < 8 ? 'Mínimo 8 caracteres' : pw2 && pw !== pw2 ? 'Las contraseñas no coinciden' : null
  const save = async () => {
    setSaving(true)
    try {
      await api.updatePassword(pw)
      toast('Contraseña actualizada')
      setPw('')
      setPw2('')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'No se pudo cambiar la contraseña', 'error')
    } finally {
      setSaving(false)
    }
  }
  return (
    <Card>
      <CardHeader title="Mi cuenta — cambiar contraseña" icon="lock" />
      <div className="grid gap-3 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Nueva contraseña">
          <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Repetila">
          <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
        <Button disabled={saving || !pw || !!error || pw !== pw2} onClick={save}>
          {saving ? 'Guardando…' : 'Cambiar'}
        </Button>
        {error && <p className="text-sm text-rose-600 sm:col-span-3">{error}</p>}
      </div>
    </Card>
  )
}
