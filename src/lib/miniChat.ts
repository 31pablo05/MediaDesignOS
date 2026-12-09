import { useSyncExternalStore } from 'react'

/**
 * Estado de la ventanita flotante del Canal (tipo mini reproductor de Spotify).
 * Se guarda en el navegador para que quede igual al recargar.
 */
export interface MiniChatState {
  /** La ventanita está abierta (fuera de la pantalla del Canal) */
  open: boolean
  /** Achicada a una barrita, sin mensajes a la vista */
  collapsed: boolean
  /** Posición elegida arrastrándola; null = lugar por defecto (abajo a la izquierda) */
  pos: { x: number; y: number } | null
}

const KEY = 'mdos-minichat'
const DEFAULT: MiniChatState = { open: false, collapsed: false, pos: null }

function load(): MiniChatState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT
  } catch {
    return DEFAULT
  }
}

let state: MiniChatState = load()
const listeners = new Set<() => void>()

export function setMiniChat(patch: Partial<MiniChatState>) {
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}

export const getMiniChat = () => state

export function useMiniChat(): MiniChatState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

/** ¿El chat se está viendo ahora? (pantalla del Canal o ventanita desplegada) */
export function chatOnScreen(pathname: string) {
  return pathname === '/canal' || (state.open && !state.collapsed)
}
