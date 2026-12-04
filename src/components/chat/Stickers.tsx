/**
 * Stickers de MediaDesign: "Monitorcito", el monitor CRT del logo, con distintas caras.
 * Son dibujos propios en SVG: no ocupan espacio en la base ni en el almacenamiento.
 */

type Face = 'feliz' | 'guino' | 'sorpresa' | 'corazones' | 'risa' | 'check' | 'pensando' | 'dormido' | 'alerta' | 'estrellas'

export interface StickerDef {
  id: string
  label: string
  face: Face
  color: string
  /** Texto oscuro para los fondos claros */
  darkText?: boolean
}

export const STICKERS: StickerDef[] = [
  { id: 'aprobado', label: '¡APROBADO!', face: 'check', color: '#10b981' },
  { id: 'listo', label: '¡LISTO!', face: 'feliz', color: '#22d3ee', darkText: true },
  { id: 'dale', label: '¡DALE!', face: 'guino', color: '#7c3aed' },
  { id: 'revisalo', label: '¿LO VES?', face: 'sorpresa', color: '#f59e0b', darkText: true },
  { id: 'urgente', label: 'URGENTE', face: 'alerta', color: '#e11d48' },
  { id: 'gracias', label: '¡GRACIAS!', face: 'corazones', color: '#d946ef' },
  { id: 'jaja', label: 'JAJAJA', face: 'risa', color: '#facc15', darkText: true },
  { id: 'eneso', label: 'EN ESO…', face: 'pensando', color: '#18375d' },
  { id: 'cafe', label: '¿CAFECITO?', face: 'dormido', color: '#92400e' },
  { id: 'genial', label: '¡QUÉ BUENO!', face: 'estrellas', color: '#f97316' },
]

export const stickerById = (id?: string) => STICKERS.find((s) => s.id === id)

const INK = '#0b1626'
const GLOW = '#00ffff'

function FaceArt({ face }: { face: Face }) {
  const eye = { stroke: GLOW, strokeWidth: 4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
  switch (face) {
    case 'feliz':
      return (
        <>
          <path d="M42 42 l6 -6 l6 6" {...eye} />
          <path d="M66 42 l6 -6 l6 6" {...eye} />
          <path d="M48 51 q12 10 24 0" {...eye} />
        </>
      )
    case 'guino':
      return (
        <>
          <path d="M42 42 l6 -6 l6 6" {...eye} />
          <path d="M66 39 h12" {...eye} />
          <path d="M48 51 q12 10 24 0" {...eye} />
        </>
      )
    case 'sorpresa':
      return (
        <>
          <circle cx="48" cy="38" r="4.5" fill={GLOW} />
          <circle cx="72" cy="38" r="4.5" fill={GLOW} />
          <circle cx="60" cy="53" r="5" {...eye} />
        </>
      )
    case 'corazones': {
      const heart = (x: number) => `M${x} 44 l-7 -7 a4 4 0 0 1 7 -5 a4 4 0 0 1 7 5 z`
      return (
        <>
          <path d={heart(48)} fill="#ff4fd8" />
          <path d={heart(72)} fill="#ff4fd8" />
          <path d="M50 51 q10 8 20 0" {...eye} />
        </>
      )
    }
    case 'risa':
      return (
        <>
          <path d="M42 34 l8 5 l-8 5" {...eye} />
          <path d="M78 34 l-8 5 l8 5" {...eye} />
          <path d="M47 49 h26 q-2 11 -13 11 q-11 0 -13 -11 z" fill={GLOW} />
        </>
      )
    case 'check':
      return <path d="M44 43 l10 10 l22 -22" stroke="#4ade80" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    case 'pensando':
      return (
        <>
          <circle cx="46" cy="35" r="3.5" fill={GLOW} />
          <circle cx="70" cy="35" r="3.5" fill={GLOW} />
          <circle cx="50" cy="51" r="2.6" fill={GLOW} />
          <circle cx="60" cy="51" r="2.6" fill={GLOW} opacity="0.75" />
          <circle cx="70" cy="51" r="2.6" fill={GLOW} opacity="0.5" />
        </>
      )
    case 'dormido':
      return (
        <>
          <path d="M42 40 q6 5 12 0" {...eye} />
          <path d="M66 40 q6 5 12 0" {...eye} />
          <path d="M55 52 h10" {...eye} />
          <text x="80" y="31" fontSize="10" fontWeight="900" fill={GLOW} fontFamily="Inter, sans-serif">z</text>
        </>
      )
    case 'alerta':
      return (
        <>
          <rect x="47" y="27" width="7" height="18" rx="2" fill="#ff3b6b" />
          <rect x="47" y="49" width="7" height="7" rx="2" fill="#ff3b6b" />
          <rect x="66" y="27" width="7" height="18" rx="2" fill="#ff3b6b" />
          <rect x="66" y="49" width="7" height="7" rx="2" fill="#ff3b6b" />
        </>
      )
    case 'estrellas': {
      const star = (cx: number) => `M${cx} 31 l2.6 5.6 l6 .7 l-4.5 4 l1.3 6 l-5.4 -3 l-5.4 3 l1.3 -6 l-4.5 -4 l6 -.7 z`
      return (
        <>
          <path d={star(48)} fill="#fde047" />
          <path d={star(72)} fill="#fde047" />
          <path d="M48 52 q12 9 24 0" {...eye} />
        </>
      )
    }
  }
}

export function Sticker({ id, size = 120 }: { id: string; size?: number | string }) {
  const s = stickerById(id)
  if (!s) return null
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={`Sticker ${s.label}`}
      style={{
        // borde blanco "troquelado" y sombra, como un sticker de verdad
        filter:
          'drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff) drop-shadow(0 4px 6px rgba(2,6,23,.35))',
      }}
    >
      <g transform="rotate(-4 60 60)">
        {/* antena */}
        <path d="M50 14 l-8 -9 M70 14 l8 -9" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        {/* gabinete */}
        <rect x="20" y="13" width="80" height="64" rx="11" fill="#ece6d6" stroke={INK} strokeWidth="3" />
        <rect x="28" y="20" width="64" height="47" rx="7" fill={INK} />
        <rect x="31" y="23" width="18" height="4" rx="2" fill="#ffffff" opacity="0.12" />
        <FaceArt face={s.face} />
        <circle cx="88" cy="72" r="2" fill={INK} />
        {/* pie */}
        <rect x="50" y="77" width="20" height="7" fill="#d6ceb6" stroke={INK} strokeWidth="3" />
        {/* cartel */}
        <rect x="5" y="84" width="110" height="28" rx="14" fill={s.color} stroke={INK} strokeWidth="3" />
        <text x="60" y="103.5" textAnchor="middle" fontFamily="Inter, Arial Black, sans-serif" fontWeight="900" fontSize={s.label.length > 9 ? 13 : 15} letterSpacing="0.5" fill={s.darkText ? INK : '#ffffff'}>
          {s.label}
        </text>
      </g>
    </svg>
  )
}

/** Monitorcito sin cartel: avatar del asistente. */
export function MonitorAvatar({ face = 'feliz', size = 40, className = '' }: { face?: Face; size?: number | string; className?: string }) {
  return (
    <svg viewBox="14 2 92 88" width={size} height={size} className={className} aria-hidden="true">
      <path d="M50 14 l-8 -9 M70 14 l8 -9" stroke="#8fe9ff" strokeWidth="3" strokeLinecap="round" />
      <rect x="20" y="13" width="80" height="64" rx="11" fill="#ece6d6" stroke={INK} strokeWidth="3" />
      <rect x="28" y="20" width="64" height="47" rx="7" fill={INK} />
      <rect x="31" y="23" width="18" height="4" rx="2" fill="#ffffff" opacity="0.12" />
      <FaceArt face={face} />
      <circle cx="88" cy="72" r="2" fill={INK} />
      <rect x="50" y="77" width="20" height="7" fill="#d6ceb6" stroke={INK} strokeWidth="3" />
    </svg>
  )
}
