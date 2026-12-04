/**
 * Compañeros del asistente: Porter, Branca y Monitorcito.
 * Los gatos se mueven solo con videos (public/pets/clips): entre video y video queda quieto
 * el primer cuadro de esos mismos videos, así no se nota el cambio. Monitorcito es un dibujo propio en SVG.
 */
import { useEffect, useState, type CSSProperties } from 'react'
import { MonitorAvatar } from '../chat/Stickers'

export type PetId = 'porter' | 'branca' | 'monitorcito'
export type Mood = 'idle' | 'happy' | 'sleep' | 'talk' | 'think' | 'surprised' | 'walk'

export const PETS: { id: PetId; name: string; blurb: string }[] = [
  { id: 'porter', name: 'Porter', blurb: 'Negro, peludo y de ojos dorados. Tranqui, pero no se le escapa nada.' },
  { id: 'branca', name: 'Branca', blurb: 'Atigrada y blanca, de ojos verdes. Curiosa y siempre atenta.' },
  { id: 'monitorcito', name: 'Monitorcito', blurb: 'El monitor del logo. Para los días más de oficina.' },
]

/** Videos de cada gato (fondo transparente) */
export type ClipId = 'saludo' | 'contento' | 'lavarse' | 'estirarse' | 'dormir'
export const CLIPS: Record<'porter' | 'branca', ClipId[]> = {
  porter: ['saludo', 'contento', 'estirarse', 'dormir'], // el de lavarse salió con un cambio de cámara: falta rehacerlo
  branca: ['saludo', 'contento', 'lavarse', 'estirarse', 'dormir'],
}

/** Gatos que tienen video "quieto" (respira, mira, mueve la cola) para cuando no pasa nada: se repite sin corte */
const IDLE_LOOP: Record<'porter' | 'branca', boolean> = { porter: false, branca: true }

type Box = { w: number; h: number; left: number; top: number }
/**
 * Dónde va cada video respecto de la imagen quieta (en % de la imagen), para que el primer cuadro
 * calce justo encima. Medido sobre cada video: los cuadrados y los horizontales tienen distinto encuadre.
 */
const SQUARE: Record<'porter' | 'branca', Box> = {
  porter: { w: 147.36, h: 161.13, left: -23.99, top: -38.86 },
  branca: { w: 149.45, h: 161.79, left: -24.92, top: -38.91 },
}
const WIDE: Record<'porter' | 'branca', Box> = {
  porter: { w: 282.69, h: 173.87, left: -91.62, top: -49.29 },
  branca: { w: 284.42, h: 173.2, left: -92.62, top: -48.73 },
}
const clipBox = (cat: 'porter' | 'branca', clip: ClipId) => (clip === 'estirarse' || clip === 'dormir' ? WIDE[cat] : SQUARE[cat])

/** Safari (iPhone y Mac) no muestra la transparencia de estos videos: ahí el gato queda quieto */
export const clipsSupported = (() => {
  if (typeof document === 'undefined') return false
  const ua = navigator.userAgent
  const safari = /safari/i.test(ua) && !/chrome|chromium|crios|android|edg/i.test(ua)
  const ios = /iphone|ipad|ipod/i.test(ua)
  return !safari && !ios && document.createElement('video').canPlayType('video/webm; codecs="vp9"') !== ''
})()

const place = (b: Box): CSSProperties => ({ width: `${b.w}%`, height: `${b.h}%`, left: `${b.left}%`, top: `${b.top}%` })

function RasterCat({ id, clip, hold, onClipEnd }: { id: 'porter' | 'branca'; clip?: ClipId | null; hold?: boolean; onClipEnd?: () => void }) {
  // shown: el video ya tiene su primer cuadro en pantalla · covered: ya terminó de aparecer encima de lo anterior
  const [shown, setShown] = useState<ClipId | null>(null)
  const [covered, setCovered] = useState<ClipId | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [loopOn, setLoopOn] = useState(false)
  useEffect(() => {
    setShown(null)
    setCovered(null)
    setLeaving(false)
  }, [clip])
  const onScreen = !!clip && shown === clip && !leaving
  const clipCovers = !!clip && covered === clip && !leaving
  // el "quieto" se apaga cuando un video lo tapó del todo y vuelve a arrancar desde el principio al terminar
  const showLoop = clipsSupported && IDLE_LOOP[id] && !clipCovers
  useEffect(() => {
    if (!showLoop) setLoopOn(false)
  }, [showLoop])
  return (
    <div className={`pet-raster pet-${id} relative h-full w-full`}>
      <img
        src={`/pets/clips/${id}-quieto.webp`}
        alt=""
        draggable={false}
        className="pointer-events-none absolute max-w-none select-none"
        style={{ ...place(SQUARE[id]), visibility: clipCovers || (showLoop && loopOn) ? 'hidden' : 'visible' }}
      />
      {showLoop && (
        <video
          src={`/pets/clips/${id}-quieto.webm`}
          autoPlay
          muted
          loop
          playsInline
          className="pointer-events-none absolute max-w-none"
          style={{ ...place(SQUARE[id]), opacity: loopOn ? 1 : 0 }}
          onPlaying={() => setLoopOn(true)}
          onError={() => setLoopOn(false)}
        />
      )}
      {clip && (
        <video
          key={clip}
          src={`/pets/clips/${id}-${clip}.webm`}
          autoPlay
          muted
          playsInline
          className="pet-clip pointer-events-none absolute max-w-none"
          style={{ ...place(clipBox(id, clip)), opacity: onScreen ? 1 : 0, transition: `opacity ${leaving ? 0.2 : 0.15}s` }}
          onPlaying={() => {
            setShown(clip)
            setTimeout(() => setCovered(clip), 160)
          }}
          onEnded={() => {
            // "dormir" se queda en el último cuadro (acurrucado) hasta que vuelva la actividad
            if (hold) return
            setLeaving(true)
            setTimeout(() => onClipEnd?.(), 220)
          }}
          onError={() => onClipEnd?.()}
        />
      )}
    </div>
  )
}

const MONITOR_FACE: Record<Mood, 'feliz' | 'guino' | 'sorpresa' | 'pensando' | 'dormido' | 'risa'> = {
  idle: 'feliz',
  walk: 'feliz',
  happy: 'risa',
  sleep: 'dormido',
  talk: 'guino',
  think: 'pensando',
  surprised: 'sorpresa',
}

/** Dibujo completo del compañero (para la mascota flotante y la elección en Configuración). */
export function PetArt({ pet, mood = 'idle', clip, hold, onClipEnd }: { pet: PetId; mood?: Mood; clip?: ClipId | null; hold?: boolean; onClipEnd?: () => void }) {
  if (pet === 'monitorcito')
    return (
      <div className="pet-body h-full w-full">
        <MonitorAvatar face={MONITOR_FACE[mood]} size="100%" className="h-full w-full" />
      </div>
    )
  return <RasterCat id={pet} clip={clip} hold={hold} onClipEnd={onClipEnd} />
}

/** Carita chica para el chat del asistente */
export function PetAvatar({ pet, mood = 'idle', size = 32, className = '' }: { pet: PetId; mood?: Mood; size?: number; className?: string }) {
  if (pet === 'monitorcito') return <MonitorAvatar face={MONITOR_FACE[mood]} size={size} className={className} />
  return (
    <img
      src={`/pets/${pet}-face.webp`}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`shrink-0 rounded-full bg-[#dfe9f3] object-cover ring-2 ring-white/70 ${mood === 'think' ? 'pet-avatar-think' : ''} ${className}`}
      style={{ width: size, height: size }}
    />
  )
}
