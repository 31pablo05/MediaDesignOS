/**
 * Compañeros del asistente: Porter, Branca y Monitorcito.
 * Los gatos siempre están en movimiento: debajo corre un video "quieto" en loop (respira, mira, mueve la cola)
 * y los otros videos (public/pets/clips) se funden encima y se vuelven a fundir al terminar, sin cuadros congelados.
 * Monitorcito es un dibujo propio en SVG.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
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

/** Duración de los fundidos entre videos (ms) */
const FADE_IN = 320
const FADE_OUT = 480

/**
 * Los videos se bajan una sola vez y quedan en memoria (blob), así cuando le toca a uno arranca al instante,
 * sin esperar la red ni mostrar un cuadro quieto mientras carga.
 */
const blobs = new Map<string, string>()
const loading = new Set<string>()
function preload(url: string) {
  if (blobs.has(url) || loading.has(url)) return
  loading.add(url)
  fetch(url)
    .then((r) => (r.ok ? r.blob() : Promise.reject()))
    .then((b) => blobs.set(url, URL.createObjectURL(b)))
    .catch(() => {})
    .finally(() => loading.delete(url))
}
const srcOf = (url: string) => blobs.get(url) ?? url
const clipUrl = (id: 'porter' | 'branca', name: string) => `/pets/clips/${id}-${name}.webm`

type Layer = 'idle' | 'clip' | 'sleep'

function RasterCat({ id, clip, hold, onClipEnd }: { id: 'porter' | 'branca'; clip?: ClipId | null; hold?: boolean; onClipEnd?: () => void }) {
  const idleRef = useRef<HTMLVideoElement>(null)
  const clipRef = useRef<HTMLVideoElement>(null)
  const sleepRef = useRef<HTMLVideoElement>(null)
  // capa que se ve adelante: el loop "quieto", el video de turno o el loop "durmiendo"
  const [front, setFrontState] = useState<Layer>('idle')
  // la capa anterior queda entera debajo hasta que la nueva terminó de aparecer (así nunca se transparenta el gato)
  const [prev, setPrev] = useState<Layer | null>(null)
  const frontRef = useRef<Layer>('idle')
  const coverTimer = useRef(0)
  const setFront = (next: Layer | ((f: Layer) => Layer)) => {
    const n = typeof next === 'function' ? next(frontRef.current) : next
    if (n === frontRef.current) return
    setPrev(frontRef.current)
    frontRef.current = n
    setFrontState(n)
    clearTimeout(coverTimer.current)
    coverTimer.current = window.setTimeout(() => setPrev(null), Math.max(FADE_IN, FADE_OUT) + 40)
  }
  const [idleReady, setIdleReady] = useState(false)
  const holdRef = useRef(hold)
  holdRef.current = hold
  const endRef = useRef(onClipEnd)
  endRef.current = onClipEnd

  // Bajar todos los videos del gato de antemano
  useEffect(() => {
    if (!clipsSupported) return
    for (const c of CLIPS[id]) preload(clipUrl(id, c))
    preload(clipUrl(id, 'durmiendo'))
  }, [id])

  /** Vuelve al loop "quieto" desde el principio (su primer cuadro es la pose base del gato) */
  const backToIdle = () => {
    const v = idleRef.current
    if (v) {
      v.currentTime = 0
      v.play().catch(() => {})
    }
    setFront('idle')
  }

  // Cuando se pide un video nuevo, se prepara escondido y se funde encima apenas está corriendo.
  // Si se saca el video (o el gato se despierta sin video), vuelve al "quieto".
  useEffect(() => {
    if (!clip) {
      if (!holdRef.current && frontRef.current !== 'idle') backToIdle()
      return
    }
    const v = clipRef.current
    if (!v) return
    let raf = 0
    let leaving = false
    let timer = 0
    const watch = () => {
      // antes de que termine se empieza a fundir, así nunca se ve el último cuadro congelado
      if (!leaving && v.duration && v.duration - v.currentTime < FADE_OUT / 1000) {
        leaving = true
        if (holdRef.current && clip === 'dormir') {
          // se queda acurrucado, pero respirando: loop "durmiendo" que arranca en el mismo cuadro final
          const s = sleepRef.current
          if (s) {
            s.currentTime = 0
            s.play().catch(() => {})
          }
          setFront('sleep')
          return
        }
        backToIdle()
        timer = window.setTimeout(() => endRef.current?.(), FADE_OUT + 40)
        return
      }
      raf = requestAnimationFrame(watch)
    }
    const onPlaying = () => {
      setFront('clip')
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(watch)
    }
    v.addEventListener('playing', onPlaying)
    let cancelled = false
    v.play().catch(() => {
      if (!cancelled) endRef.current?.()
    })
    return () => {
      cancelled = true
      v.removeEventListener('playing', onPlaying)
      cancelAnimationFrame(raf)
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip])

  // Si se despierta sin video que lo saque del sueño, vuelve al "quieto"
  useEffect(() => {
    if (!hold && !clip && front === 'sleep') backToIdle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hold, clip, front])

  // El "quieto" se pausa mientras está tapado (ahorra batería) y se retoma al volver
  useEffect(() => {
    const v = idleRef.current
    if (!v) return
    if (front === 'idle') {
      v.play().catch(() => {})
      return
    }
    const t = window.setTimeout(() => v.pause(), FADE_IN + 60)
    return () => clearTimeout(t)
  }, [front])

  // El loop "durmiendo" se frena cuando ya no se ve
  useEffect(() => {
    const s = sleepRef.current
    if (!s || front === 'sleep') return
    const t = window.setTimeout(() => s.pause(), FADE_OUT + 60)
    return () => clearTimeout(t)
  }, [front])

  const clipSrc = useMemo(() => (clip ? srcOf(clipUrl(id, clip)) : ''), [id, clip])
  /** capas de abajo: aparecen al instante y se van recién cuando la de arriba ya las tapó */
  const under = (layer: Layer) => ({ opacity: front === layer || prev === layer ? 1 : 0 })
  /** el video de turno va arriba de todo y es el que se funde */
  const top = (on: boolean) => ({ opacity: on ? 1 : 0, transition: `opacity ${on ? FADE_IN : FADE_OUT}ms ease-in-out` })

  if (!clipsSupported)
    // Safari no muestra la transparencia de estos videos: la imagen respira por CSS para no quedar dura
    return (
      <div className={`pet-raster pet-${id} relative h-full w-full`}>
        <img
          src={`/pets/clips/${id}-quieto.webp`}
          alt=""
          draggable={false}
          className="pet-still pointer-events-none absolute max-w-none select-none"
          style={place(SQUARE[id])}
        />
      </div>
    )

  return (
    <div className={`pet-raster pet-${id} relative h-full w-full`}>
      {/* solo hasta que el loop pinta su primer cuadro (la primera vez que carga la página) */}
      {!idleReady && (
        <img
          src={`/pets/clips/${id}-quieto.webp`}
          alt=""
          draggable={false}
          className="pet-still pointer-events-none absolute max-w-none select-none"
          style={place(SQUARE[id])}
        />
      )}
      <video
        ref={idleRef}
        src={clipUrl(id, 'quieto')}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="pointer-events-none absolute max-w-none"
        style={{ ...place(SQUARE[id]), ...(idleReady ? under('idle') : { opacity: 0 }) }}
        onPlaying={() => setIdleReady(true)}
      />
      {/* acurrucado respirando, después de "dormir" */}
      <video
          ref={sleepRef}
          src={clipUrl(id, 'durmiendo')}
          muted
          loop
          playsInline
          preload="auto"
          className="pointer-events-none absolute max-w-none"
          style={{ ...place(WIDE[id]), ...under('sleep') }}
        />
      {clip && (
        <video
          key={clip}
          ref={clipRef}
          src={clipSrc}
          muted
          playsInline
          preload="auto"
          className="pet-clip pointer-events-none absolute max-w-none"
          style={{ ...place(clipBox(id, clip)), ...top(front === 'clip') }}
          onError={() => {
            backToIdle()
            onClipEnd?.()
          }}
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
  // key: al cambiar de gato se arma de cero (si no, un video a medias del otro gato quedaba trabado)
  return <RasterCat key={pet} id={pet} clip={clip} hold={hold} onClipEnd={onClipEnd} />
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
