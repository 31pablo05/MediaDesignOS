import { useEffect, useState } from 'react'
import type { Mood, PetId } from '../components/mascot/Pets'

/** Preferencias del compañero, por dispositivo */
export interface MascotPrefs {
  pet: PetId
  visible: boolean
  walk: boolean
  /** Dónde lo dejaste arrastrándolo (px desde el borde derecho y de abajo). Sin esto, va en la esquina. */
  pos?: { right: number; bottom: number } | null
}

const KEY = 'mdos-mascot'
const DEFAULTS: MascotPrefs = { pet: 'porter', visible: true, walk: true }

export function getMascotPrefs(): MascotPrefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

export function setMascotPrefs(patch: Partial<MascotPrefs>) {
  const next = { ...getMascotPrefs(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('mdos-mascot-prefs'))
  return next
}

export interface MascotSay {
  text: string
  mood?: Mood
  /** Ruta a la que lleva tocar el globito */
  to?: string
  /** Segundos que queda visible */
  seconds?: number
}

/** Que el compañero diga algo (desde cualquier parte de la app) */
export const mascotSay = (say: MascotSay) => window.dispatchEvent(new CustomEvent('mdos-mascot-say', { detail: say }))

/** Avisar que la IA está pensando (pone cara de pensar) */
export const mascotThinking = (on: boolean) => window.dispatchEvent(new CustomEvent('mdos-mascot-think', { detail: on }))

export function useMascotPrefs() {
  const [prefs, setPrefs] = useState<MascotPrefs>(getMascotPrefs)
  useEffect(() => {
    const sync = () => setPrefs(getMascotPrefs())
    window.addEventListener('mdos-mascot-prefs', sync)
    return () => window.removeEventListener('mdos-mascot-prefs', sync)
  }, [])
  return prefs
}
