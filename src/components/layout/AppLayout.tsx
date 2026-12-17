import { Suspense, useEffect, useRef, useState } from 'react'
import LiveAlerts from './LiveAlerts'
import Reminders from './Reminders'
import { InstallAppButton } from '../InstallApp'
import { ThemeToggle } from '../ThemeSwitch'
import { AssistantButton, AssistantHost } from '../assistant/Assistant'
import Mascot from '../mascot/Mascot'
import MiniChat from '../chat/MiniChat'
import { setMiniChat } from '../../lib/miniChat'
import UpdateBanner from './UpdateBanner'
import RunningTimer from './RunningTimer'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { relativeTime } from '../../lib/dates'
import { useApp } from '../../state/store'
import TaskDrawer from '../tasks/TaskDrawer'
import TaskForm from '../tasks/TaskForm'
import { Avatar, Icon, LogoMark } from '../ui'
import CommandPalette from './CommandPalette'
import { EventFormHost, openEventForm } from '../../pages/Calendario'
import { DealFormHost, openDealForm } from '../../pages/Ventas'
import { ClientFormHost, openClientForm } from '../../pages/Clientes'
import { openIdeaForm } from '../../pages/Ideas'

const NAV = [
  { to: '/', label: 'Inicio', icon: 'home' },
  { to: '/mi-trabajo', label: 'Mi trabajo', icon: 'check' },
  { to: '/equipo', label: 'Tablero del equipo', icon: 'users' },
  { to: '/canal', label: 'Canal', icon: 'message' },
  { to: '/vista-global', label: 'Vista global', icon: 'grid' },
  { to: '/mediadesign', label: 'Etapas', icon: 'columns' },
  { to: '/ideas', label: 'Ideas', icon: 'bulb' },
  { to: '/calendario', label: 'Calendario', icon: 'calendar' },
]
const WORK = [{ to: '/clientes', label: 'Clientes', icon: 'folder' }]
const BUSINESS = [
  { to: '/ventas', label: 'Ventas', icon: 'deal' },
  { to: '/cobros', label: 'Cobros', icon: 'money' },
  { to: '/numeros', label: 'Números', icon: 'chart' },
]

export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setMenuOpen(false), [location.pathname])

  return (
    <div className="min-h-dvh bg-[#f3f6fa] text-slate-800">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="lg:pl-64">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="space-y-4 pt-2">
                <div className="h-9 w-56 animate-pulse rounded-lg bg-slate-200/70" />
                <div className="h-40 animate-pulse rounded-2xl bg-slate-200/50" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
      <TaskDrawer />
      <TaskForm />
      <CommandPalette />
      <EventFormHost />
      <DealFormHost />
      <ClientFormHost />
      <Toasts />
      <LiveAlerts />
      <Reminders />
      <AssistantHost />
      <MiniChat />
      <Mascot />
      <UpdateBanner />
    </div>
  )
}

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { members, online, setPaletteOpen, mode } = useApp()
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden" onClick={onClose} />}
      <aside
        className={`theme-fixed fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0b1626] text-slate-300 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center gap-2.5 px-5 pb-6 pt-6">
          <LogoMark size={34} />
          <div className="leading-tight">
            <p className="text-[17px] font-bold text-white">
              MediaDesign <span className="text-cyan-300">OS</span>
            </p>
            <p className="text-[11px] text-slate-400">Estudio Digital Integral</p>
          </div>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3">
          <NavGroup items={NAV} />
          <NavGroup title="Trabajo" items={WORK} />
          <NavGroup title="Negocio" items={BUSINESS} />
          <div className="space-y-0.5 border-t border-white/10 pt-4">
            <button onClick={() => setPaletteOpen(true)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/5 hover:text-white">
              <Icon name="search" />
              <span className="flex-1 text-left">Buscar</span>
              <kbd className="rounded border border-white/15 px-1.5 text-[10px] text-slate-400">Ctrl K</kbd>
            </button>
            <NavItem to="/configuracion" label="Configuración" icon="settings" />
          </div>

          <div className="border-t border-white/10 pt-4">
            <InstallAppButton />
            <p className="mb-2 flex items-center gap-2 px-3 text-xs text-slate-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> Colaboradores
            </p>
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-3 py-1.5">
                <div className="relative">
                  <Avatar member={m} size={32} />
                  {online.includes(m.id) && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0b1626] bg-emerald-400" />}
                </div>
                <div className="leading-tight">
                  <p className="text-sm font-medium text-white">{m.name}</p>
                  <p className="text-xs text-slate-400">{online.includes(m.id) ? 'En línea' : 'Desconectado'}</p>
                </div>
              </div>
            ))}
          </div>
        </nav>

        <div className="flex items-end justify-between px-5 py-5">
          <p className="text-[13px] italic leading-snug text-slate-400">
            Ideas
            <br />
            Contenido
            <br />
            Marcas que crecen.
          </p>
          {mode === 'demo' && <span className="rounded-md bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">Demo</span>}
        </div>
      </aside>
    </>
  )
}

function NavGroup({ title, items }: { title?: string; items: { to: string; label: string; icon: string }[] }) {
  return (
    <div className="space-y-0.5">
      {title && <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</p>}
      {items.map((it) => (
        <NavItem key={it.to} {...it} />
      ))}
    </div>
  )
}

function NavItem({ to, label, icon }: { to: string; label: string; icon: string }) {
  const { db, userId, chatSeen } = useApp()
  const location = useLocation()
  const badge =
    to === '/canal'
      ? db.messages.filter((m) => m.author_id !== userId && m.created_at > chatSeen).length
      : to === '/equipo'
        ? db.tasks.filter((t) => t.assignee_id === userId && t.requested_by && t.stage !== 'aprobado').length
        : 0
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
          isActive ? 'bg-[#18375d] font-medium text-white shadow-[inset_3px_0_0_#00ffff]' : 'hover:bg-white/5 hover:text-white'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon name={icon} className={isActive ? 'text-cyan-300' : ''} />
          <span className="flex-1">{label}</span>
          {badge > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#ff00ff] px-1.5 text-[11px] font-bold text-white">{badge}</span>}
          {to === '/canal' && location.pathname !== '/canal' && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                // abre el Canal en la ventanita flotante sin salir de la pantalla actual
                e.preventDefault()
                e.stopPropagation()
                setMiniChat({ open: true, collapsed: false })
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                e.stopPropagation()
                setMiniChat({ open: true, collapsed: false })
              }}
              className="grid h-6 w-6 place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-cyan-300"
              title="Abrir el Canal en una ventanita flotante"
              aria-label="Abrir el Canal en una ventanita"
            >
              <Icon name="minimize" size={14} />
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const { setPaletteOpen } = useApp()
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <button onClick={onMenu} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Menú">
          <Icon name="menu" />
        </button>
        <button
          onClick={() => setPaletteOpen(true)}
          className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-sm text-slate-400 hover:border-slate-300 sm:max-w-md"
        >
          <Icon name="search" size={17} />
          <span className="min-w-0 flex-1 truncate">Buscar o capturar algo rápido…</span>
          <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 text-[11px] text-slate-500 sm:block">Ctrl + K</kbd>
        </button>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <RunningTimer />
          <CreateMenu />
          <AssistantButton />
          <ThemeToggle />
          <Notifications />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, close])
  return ref
}

function CreateMenu() {
  const { newTask } = useApp()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useClickOutside(open, () => setOpen(false))
  const items = [
    { label: 'Nueva tarea', icon: 'check', run: () => newTask() },
    { label: 'Nueva idea', icon: 'bulb', run: () => { navigate('/ideas'); setTimeout(openIdeaForm, 50) } },
    { label: 'Nuevo evento', icon: 'calendar', run: () => openEventForm() },
    { label: 'Nuevo cliente', icon: 'users', run: () => openClientForm() },
    { label: 'Nueva oportunidad', icon: 'deal', run: () => openDealForm() },
  ]
  return (
    <div className="relative" ref={ref}>
      <div className="flex overflow-hidden rounded-xl bg-[#18375d] text-white shadow-sm">
        <button onClick={() => newTask()} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium hover:bg-[#214a7a] sm:px-4">
          <Icon name="plus" size={17} />
          <span className="hidden sm:inline">Crear</span>
        </button>
        <button onClick={() => setOpen((v) => !v)} className="border-l border-white/15 px-2 hover:bg-[#214a7a]" aria-label="Más opciones">
          <Icon name="chevronDown" size={16} />
        </button>
      </div>
      {open && (
        <div className="absolute right-0 top-12 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          {items.map((it) => (
            <button
              key={it.label}
              onClick={() => {
                setOpen(false)
                it.run()
              }}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
            >
              <Icon name={it.icon} size={17} className="text-slate-500" />
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Notifications() {
  const { db, userId, actions, openTask } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useClickOutside(open, () => setOpen(false))
  const mine = db.notifications.filter((n) => n.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const unread = mine.filter((n) => !n.read_at).length
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100 sm:p-2.5" aria-label="Notificaciones">
        <Icon name="bell" size={20} />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#ff00ff] px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold text-slate-900">Notificaciones</p>
            {unread > 0 && (
              <button onClick={() => actions.markAllRead()} className="text-xs font-medium text-[#18375d] hover:underline">
                Marcar todas como leídas
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {mine.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">No tenés notificaciones.</p>}
            {mine.slice(0, 30).map((n) => (
              <button
                key={n.id}
                onClick={() => {
                  if (!n.read_at) actions.markRead(n.id)
                  if (n.entity_type === 'task' && n.entity_id) openTask(n.entity_id)
                  setOpen(false)
                }}
                className={`flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${n.read_at ? '' : 'bg-cyan-50/40'}`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-[#ff00ff]'}`} />
                <span>
                  <span className="block text-sm text-slate-800">{n.message}</span>
                  <span className="text-xs text-slate-400">{relativeTime(n.created_at)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function UserMenu() {
  const { me, signOut, mode } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useClickOutside(open, () => setOpen(false))
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-xl p-1 hover:bg-slate-100 sm:pr-2">
        <Avatar member={me} size={34} />
        <span className="hidden text-sm font-medium text-slate-800 sm:block">{me.name}</span>
        <Icon name="chevronDown" size={15} className="hidden text-slate-500 sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          <p className="px-4 py-2 text-xs text-slate-500">{mode === 'demo' ? 'Modo demo' : 'Conectado a Supabase'}</p>
          <button onClick={() => signOut()} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50">
            <Icon name="logout" size={17} /> {mode === 'demo' ? 'Cambiar de usuario' : 'Cerrar sesión'}
          </button>
        </div>
      )}
    </div>
  )
}

function Toasts() {
  const { toasts } = useApp()
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${t.tone === 'error' ? 'bg-rose-600 text-white' : 'bg-[#0b1626] text-white'}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
