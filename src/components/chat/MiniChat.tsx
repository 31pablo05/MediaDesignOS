import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { messagePreview } from '../../lib/messages'
import { setMiniChat, useMiniChat } from '../../lib/miniChat'
import { useApp } from '../../state/store'
import { Avatar, Icon } from '../ui'

// La conversación vive en la pantalla del Canal; se descarga recién cuando se abre la ventanita
const ChatThread = lazy(() => import('../../pages/Canal').then((m) => ({ default: m.ChatThread })))

const W = 370
const H = 520
const BAR_H = 64
const MARGIN = 12

function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return vp
}

/**
 * El Canal en una ventanita flotante (como el mini reproductor de Spotify):
 * se puede achicar a una barrita, arrastrar a cualquier lado y seguir trabajando en otras pantallas.
 */
export default function MiniChat() {
  const { open, collapsed, pos } = useMiniChat()
  const location = useLocation()
  const navigate = useNavigate()
  const { db, userId, chatSeen, member, online } = useApp()
  const vp = useViewport()
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null)
  const [live, setLive] = useState<{ x: number; y: number } | null>(null)

  if (!open || location.pathname === '/canal') return null

  const mobile = vp.w < 640
  const width = Math.min(W, vp.w - MARGIN * 2)
  const height = collapsed ? BAR_H : Math.min(mobile ? Math.round(vp.h * 0.62) : H, vp.h - MARGIN * 2)
  const defaultPos = { x: vp.w >= 1024 ? 256 + 24 : MARGIN, y: vp.h - height - MARGIN }
  const raw = live ?? pos ?? defaultPos
  // siempre dentro de la pantalla, aunque cambie el tamaño de la ventana o se despliegue
  const x = Math.max(MARGIN, Math.min(raw.x, vp.w - width - MARGIN))
  const y = Math.max(MARGIN, Math.min(raw.y, vp.h - height - MARGIN))

  const others = db.messages.filter((m) => m.author_id !== userId)
  const unread = others.filter((m) => m.created_at > chatSeen).length
  const last = [...db.messages].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
  const partner = member(others[others.length - 1]?.author_id) ?? undefined

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    drag.current = { dx: e.clientX - x, dy: e.clientY - y, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const nx = e.clientX - d.dx
    const ny = e.clientY - d.dy
    if (!d.moved && Math.abs(nx - x) + Math.abs(ny - y) < 4) return
    d.moved = true
    setLive({ x: nx, y: ny })
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved) {
      setMiniChat({ pos: { x, y } })
      setLive(null)
    } else if (d && collapsed) {
      // un toque (sin arrastrar) sobre la barrita la despliega
      setMiniChat({ collapsed: false })
    }
  }

  const headerBtn = 'grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white'

  return (
    <div
      className={`fixed z-[45] flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl ${live ? '' : 'transition-[height,top] duration-200'}`}
      style={{ left: x, top: y, width, height }}
      role="dialog"
      aria-label="Canal del equipo (ventanita)"
    >
      <div
        className="theme-fixed flex shrink-0 cursor-grab touch-none select-none items-center gap-2.5 bg-[#0b1626] px-3 text-white active:cursor-grabbing"
        style={{ height: BAR_H }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        title="Arrastrala a donde quieras"
      >
        <div className="relative shrink-0">
          {partner ? <Avatar member={partner} size={36} /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-[#18375d]"><Icon name="message" size={18} /></span>}
          {partner && online.includes(partner.id) && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0b1626] bg-emerald-400" />}
          {collapsed && unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#ff00ff] px-1 text-[11px] font-bold text-white">{unread}</span>
          )}
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            Canal <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
          </p>
          <p className="truncate text-xs text-slate-400">
            {collapsed && last ? `${member(last.author_id)?.name ?? ''}: ${messagePreview(last)}` : partner && online.includes(partner.id) ? `${partner.name} está en línea` : 'Arrastrala a donde quieras'}
          </p>
        </div>
        <button onClick={() => setMiniChat({ collapsed: !collapsed })} className={headerBtn} title={collapsed ? 'Desplegar' : 'Achicar a una barrita'} aria-label={collapsed ? 'Desplegar' : 'Achicar'}>
          <Icon name="chevronDown" size={18} className={collapsed ? 'rotate-180' : ''} />
        </button>
        <button onClick={() => navigate('/canal')} className={headerBtn} title="Abrir el Canal en pantalla completa" aria-label="Pantalla completa">
          <Icon name="maximize" size={16} />
        </button>
        <button onClick={() => setMiniChat({ open: false })} className={headerBtn} title="Cerrar la ventanita" aria-label="Cerrar">
          <Icon name="x" size={18} />
        </button>
      </div>

      {!collapsed && (
        <div className="flex min-h-0 flex-1 flex-col">
          <Suspense fallback={<div className="grid flex-1 place-items-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#18375d]" /></div>}>
            <ChatThread compact />
          </Suspense>
        </div>
      )}
    </div>
  )
}
