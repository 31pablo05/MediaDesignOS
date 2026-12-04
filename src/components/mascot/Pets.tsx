/**
 * Compañeros del asistente: Porter, Branca y Monitorcito.
 * Los gatos son ilustraciones (public/pets) con párpados y movimientos animados por CSS (src/mascot.css);
 * Monitorcito es un dibujo propio en SVG.
 */
import { useEffect, useState } from 'react'
import { MonitorAvatar } from '../chat/Stickers'

export type PetId = 'porter' | 'branca' | 'monitorcito'
export type Mood = 'idle' | 'happy' | 'sleep' | 'talk' | 'think' | 'surprised' | 'walk'

export const PETS: { id: PetId; name: string; blurb: string }[] = [
  { id: 'porter', name: 'Porter', blurb: 'Negro, peludo y de ojos dorados. Tranqui, pero no se le escapa nada.' },
  { id: 'branca', name: 'Branca', blurb: 'Atigrada y blanca, de ojos verdes. Curiosa y siempre atenta.' },
  { id: 'monitorcito', name: 'Monitorcito', blurb: 'El monitor del logo. Para los días más de oficina.' },
]

/** Datos de cada gato: proporción de la imagen y dónde están los ojos (en % de la imagen) */
const CATS: Record<'porter' | 'branca', { ratio: number; eyes: { x: number; y: number; w: number; h: number; lid: string }[] }> = {
  branca: {
    ratio: 1.0826,
    eyes: [
      { x: 60.55, y: 29.77, w: 7.4, h: 6.84, lid: '#b39276' },
      { x: 73.5, y: 27.11, w: 5.55, h: 6.01, lid: '#c4a386' },
    ],
  },
  porter: {
    ratio: 1.0934,
    eyes: [
      { x: 64.61, y: 26.27, w: 7.32, h: 7.17, lid: '#29211f' },
      { x: 77.35, y: 24.19, w: 5.49, h: 6.34, lid: '#271e1c' },
    ],
  },
}

/**
 * Gato ilustrado (imagen) con párpados animados encima de los ojos:
 * parpadea solo, y al dormir los ojos quedan cerrados.
 */
/** Videos de cada gato (fondo transparente) */
export type ClipId = 'saludo' | 'contento' | 'lavarse' | 'estirarse' | 'dormir'
export const CLIPS: Record<'porter' | 'branca', ClipId[]> = {
  porter: ['saludo', 'contento', 'estirarse', 'dormir'], // el de lavarse salió con un cambio de cámara: falta rehacerlo
  branca: ['saludo', 'contento', 'lavarse', 'estirarse', 'dormir'],
}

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

/** Safari (iPhone y Mac) no muestra la transparencia de estos videos: ahí quedan las animaciones de siempre */
export const clipsSupported = (() => {
  if (typeof document === 'undefined') return false
  const ua = navigator.userAgent
  const safari = /safari/i.test(ua) && !/chrome|chromium|crios|android|edg/i.test(ua)
  const ios = /iphone|ipad|ipod/i.test(ua)
  return !safari && !ios && document.createElement('video').canPlayType('video/webm; codecs="vp9"') !== ''
})()

function RasterCat({ id, mood, clip, hold, onClipEnd }: { id: 'porter' | 'branca'; mood: Mood; clip?: ClipId | null; hold?: boolean; onClipEnd?: () => void }) {
  const cat = CATS[id]
  const closed = mood === 'sleep' || mood === 'happy'
  const [playing, setPlaying] = useState(false)
  const box = clip ? clipBox(id, clip) : SQUARE[id]
  // cada video nuevo arranca oculto hasta que tiene su primer cuadro (así no parpadea)
  useEffect(() => {
    setPlaying(false)
  }, [clip])
  return (
    <div className={`pet-raster pet-${id} relative h-full w-full`}>
      <div className={`pet-raster-body relative h-full w-full ${clip ? '' : 'pet-body'}`} style={clip ? { animation: 'none' } : undefined}>
        <img
          src={`/pets/${id}.webp`}
          alt=""
          draggable={false}
          className="pointer-events-none h-full w-full select-none object-contain transition-opacity duration-300"
          style={{ opacity: playing ? 0 : 1 }}
        />
        {!playing &&
          cat.eyes.map((e, i) => (
            <span
              key={i}
              className={`pet-lid absolute ${closed ? 'pet-lid-closed' : ''} ${mood === 'happy' ? 'pet-lid-happy' : ''}`}
              style={{
                left: `${e.x - (e.w * 1.18) / 2}%`,
                top: `${e.y - (e.h * 1.2) / 2}%`,
                width: `${e.w * 1.18}%`,
                height: `${e.h * 1.2}%`,
                background: e.lid,
                animationDelay: `${i * 30}ms`,
              }}
            />
          ))}
        {clip && (
          <video
            key={clip}
            src={`/pets/clips/${id}-${clip}.webm`}
            autoPlay
            muted
            playsInline
            className="pet-clip pointer-events-none absolute max-w-none transition-opacity duration-300"
            style={{ width: `${box.w}%`, height: `${box.h}%`, left: `${box.left}%`, top: `${box.top}%`, opacity: playing ? 1 : 0 }}
            onPlaying={() => setPlaying(true)}
            onEnded={() => {
              // "dormir" se queda en el último cuadro (acurrucado) hasta que vuelva la actividad
              if (hold) return
              setPlaying(false)
              setTimeout(() => onClipEnd?.(), 300)
            }}
            onError={() => onClipEnd?.()}
          />
        )}
      </div>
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
  return <RasterCat id={pet} mood={mood} clip={clip} hold={hold} onClipEnd={onClipEnd} />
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
