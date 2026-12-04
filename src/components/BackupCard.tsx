import { useState } from 'react'
import { api } from '../data/api'
import { relativeTime, today } from '../lib/dates'
import { errorText, useApp } from '../state/store'
import { Button, Card, CardHeader, Icon } from './ui'

const KEY = 'mdos-last-backup'

/** Copia de seguridad: el plan gratis de Supabase no hace backups automáticos. */
export function BackupCard() {
  const { workspaceId, members, toast, mode } = useApp()
  const [busy, setBusy] = useState(false)
  const [last, setLast] = useState(() => localStorage.getItem(KEY))
  const old = !last || Date.now() - new Date(last).getTime() > 30 * 864e5

  const download = async () => {
    setBusy(true)
    try {
      const data = await api.loadAll(workspaceId)
      const backup = {
        app: 'MediaDesign OS',
        exportado: new Date().toISOString(),
        modo: mode,
        equipo: members.map((m) => ({ id: m.id, nombre: m.name })),
        tablas: data,
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `mediadesign-os-backup-${today()}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      const now = new Date().toISOString()
      localStorage.setItem(KEY, now)
      setLast(now)
      toast('Backup descargado')
    } catch (e) {
      toast(`No se pudo armar el backup: ${errorText(e)}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader title="Copia de seguridad" icon="download" />
      <div className="flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-slate-600">
            Descarga un archivo con todas las tareas, clientes, proyectos, ventas, cobros, ideas, eventos y mensajes. Guardalo en Drive una vez por mes: el plan gratis de Supabase no hace copias automáticas.
          </p>
          <p className={`mt-1.5 flex items-center gap-1.5 text-xs ${old ? 'font-medium text-amber-700' : 'text-slate-500'}`}>
            <Icon name={old ? 'alert' : 'check'} size={13} />
            {last ? `Último backup desde esta compu: ${relativeTime(last)}` : 'Todavía no se descargó ningún backup desde esta compu'}
          </p>
        </div>
        <Button onClick={download} disabled={busy}>
          <Icon name="download" size={15} /> {busy ? 'Armando…' : 'Descargar backup'}
        </Button>
      </div>
    </Card>
  )
}
