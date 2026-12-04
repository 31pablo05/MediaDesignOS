import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import type { Member } from '../../lib/types'
import { Icon } from './Icon'

export { Icon }

/** Letras "MD" pixeladas (como el logo MEDIA DESIGN) en una grilla de 11×5. */
const PIXEL_MD = ['X...X.XXXX.', 'XX.XX.X...X', 'X.X.X.X...X', 'X...X.X...X', 'X...X.XXXX.']
export function pixelRects(x0: number, y0: number, cell: number, fill: string) {
  const out: React.ReactElement[] = []
  PIXEL_MD.forEach((row, r) =>
    row.split('').forEach((c, col) => {
      if (c === 'X') out.push(<rect key={`${fill}-${r}-${col}`} x={x0 + col * cell} y={y0 + r * cell} width={cell} height={cell} fill={fill} />)
    }),
  )
  return out
}

/** Marca chica: monitor CRT con "MD" pixelado y glitch cian/magenta. */
export function LogoMark({ size = 32 }: { size?: number }) {
  const cell = 22
  const x0 = 135
  const y0 = 160
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <rect x="196" y="398" width="120" height="40" fill="#cfc6ae" />
      <rect x="132" y="430" width="248" height="36" rx="14" fill="#e6dec8" />
      <rect x="52" y="56" width="408" height="350" rx="56" fill="#ece5d2" />
      <rect x="92" y="96" width="328" height="238" rx="30" fill="#18375d" />
      {pixelRects(x0 - 7, y0, cell, '#ff00ff')}
      {pixelRects(x0 + 7, y0, cell, '#00ffff')}
      {pixelRects(x0, y0, cell, '#ffffff')}
      <circle cx="404" cy="372" r="11" fill="#22c55e" />
    </svg>
  )
}

/** Logo completo de la marca (monitor MEDIA DESIGN). */
export function BrandMonitor({ className = '' }: { className?: string }) {
  return <img src="/brand/monitor.webp" alt="MediaDesign — Estudio Digital Integral" className={className} draggable={false} />
}

const AVATAR_COLORS = ['bg-[#18375d] text-white', 'bg-[#ff00ff] text-white', 'bg-cyan-500 text-white', 'bg-violet-600 text-white']

export function Avatar({ member, size = 28, ring = false }: { member?: Member; size?: number; ring?: boolean }) {
  if (!member) {
    return (
      <span className="grid shrink-0 place-items-center rounded-full border border-dashed border-slate-300 text-[10px] text-slate-400" style={{ width: size, height: size }} title="Libre — sin asignar">
        —
      </span>
    )
  }
  if (member.avatar_url) {
    return (
      <img
        src={member.avatar_url}
        alt={member.name}
        title={member.name}
        className={`shrink-0 rounded-full object-cover ${ring ? 'ring-2 ring-white' : ''}`}
        style={{ width: size, height: size }}
      />
    )
  }
  const color = member.name.toLowerCase().startsWith('y') ? AVATAR_COLORS[1] : member.name.toLowerCase().startsWith('p') ? AVATAR_COLORS[0] : AVATAR_COLORS[(member.name.charCodeAt(0) % 2) + 2]
  return (
    <span
      title={member.name}
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${color} ${ring ? 'ring-2 ring-white' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {member.name.charAt(0).toUpperCase()}
    </span>
  )
}

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${className}`}>{children}</span>
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-[#18375d] text-white hover:bg-[#214a7a] shadow-sm',
  secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100',
  danger: 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm',
}

export function Button({ variant = 'primary', size = 'md', className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'} ${BTN[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}>{children}</section>
}

export function CardHeader({ title, icon, action, count }: { title: string; icon?: string; action?: ReactNode; count?: number }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900">
        {icon && <Icon name={icon} size={17} className="text-slate-500" />}
        {title}
        {count != null && count > 0 && <span className="rounded-full bg-rose-500 px-1.5 text-xs font-semibold text-white">{count}</span>}
      </h2>
      {action}
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  )
}

const inputCls = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-100'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ''}`} />
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={`${inputCls} resize-y ${props.className ?? ''}`} />
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} ${props.className ?? ''}`} />
}

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cerrar">
            <Icon name="x" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[1px]" onMouseDown={onClose}>
      <aside onMouseDown={(e) => e.stopPropagation()} className="flex h-dvh w-full flex-col overflow-hidden bg-[#f6f8fb] shadow-2xl sm:max-w-2xl">
        {children}
      </aside>
    </div>
  )
}

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
}

export function EmptyState({ icon = 'inbox', title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <span className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-400">
        <Icon name={icon} size={20} />
      </span>
      <p className="font-medium text-slate-700">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, subtitle, icon, actions }: { title: string; subtitle?: string; icon?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
          {icon && <Icon name={icon} size={24} className="text-[#18375d]" />}
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${value === it.value ? 'bg-[#0b1626] text-white shadow' : 'text-slate-600 hover:text-slate-900'}`}
        >
          {it.label}
          {it.count != null && <span className={`ml-1.5 text-xs ${value === it.value ? 'theme-fixed text-cyan-300' : 'text-slate-400'}`}>{it.count}</span>}
        </button>
      ))}
    </div>
  )
}
