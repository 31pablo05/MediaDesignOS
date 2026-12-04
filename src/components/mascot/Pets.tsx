/**
 * Compañeros del asistente: Porter, Branca y Monitorcito.
 * Los gatos son ilustraciones (public/pets) con párpados y movimientos animados por CSS (src/mascot.css);
 * Monitorcito es un dibujo propio en SVG.
 */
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
function RasterCat({ id, mood }: { id: 'porter' | 'branca'; mood: Mood }) {
  const cat = CATS[id]
  const closed = mood === 'sleep' || mood === 'happy'
  return (
    <div className={`pet-raster pet-${id} relative h-full w-full`}>
      <div className="pet-body pet-raster-body relative h-full w-full">
        <img src={`/pets/${id}.webp`} alt="" draggable={false} className="pointer-events-none h-full w-full select-none object-contain" />
        {cat.eyes.map((e, i) => (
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
export function PetArt({ pet, mood = 'idle' }: { pet: PetId; mood?: Mood }) {
  if (pet === 'monitorcito')
    return (
      <div className="pet-body h-full w-full">
        <MonitorAvatar face={MONITOR_FACE[mood]} size="100%" className="h-full w-full" />
      </div>
    )
  return <RasterCat id={pet} mood={mood} />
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
