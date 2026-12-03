import { useEffect, useState } from 'react'
import { api } from '../data/api'

/** Límite por archivo del plan gratis de Supabase */
export const MAX_FILE_MB = 50
/** Espacio total del plan gratis */
export const STORAGE_LIMIT_MB = 1024

const MAX_SIDE = 2160 // suficiente para revisar una placa 1080×1350 con zoom
const THUMB_SIDE = 480

export interface PreparedPiece {
  kind: 'image' | 'video'
  file: Blob
  mime: string
  ext: string
  name: string
  thumb: Blob | null
  width: number | null
  height: number | null
  duration: number | null
}

export const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)

/** Tamaño legible: "850 KB", "4.4 MB" */
export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${mb(bytes)} MB`)

export function formatDuration(s: number | null | undefined) {
  if (!s && s !== 0) return ''
  const t = Math.round(s)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

function extOf(name: string, mime: string) {
  const fromName = name.split('.').pop()?.toLowerCase()
  if (fromName && fromName.length <= 5 && fromName !== name.toLowerCase()) return fromName
  return mime.split('/')[1]?.replace('quicktime', 'mov').replace('jpeg', 'jpg') ?? 'bin'
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), type, quality))
}

function drawScaled(source: CanvasImageSource, w: number, h: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff' // los PNG transparentes quedan sobre blanco
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function loadImage(file: Blob) {
  const url = URL.createObjectURL(file)
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('No se pudo leer la imagen (¿formato HEIC? exportala como JPG o PNG)'))
      img.src = url
    })
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

async function prepareImage(file: File): Promise<PreparedPiece> {
  const img = await loadImage(file)
  const w = img.naturalWidth
  const h = img.naturalHeight
  const thumbCanvas = drawScaled(img, w, h, THUMB_SIDE)
  const thumb = await toBlob(thumbCanvas, 'image/jpeg', 0.8)
  // GIFs y archivos livianos de tamaño razonable se suben tal cual (no se pierde calidad)
  const keep = file.type === 'image/gif' || (Math.max(w, h) <= MAX_SIDE && file.size <= 3 * 1024 * 1024)
  if (keep) {
    return { kind: 'image', file, mime: file.type || 'image/jpeg', ext: extOf(file.name, file.type), name: file.name, thumb, width: w, height: h, duration: null }
  }
  const canvas = drawScaled(img, w, h, MAX_SIDE)
  const out = await toBlob(canvas, 'image/jpeg', 0.9)
  return {
    kind: 'image',
    file: out,
    mime: 'image/jpeg',
    ext: 'jpg',
    name: file.name.replace(/\.[^.]+$/, '') + '.jpg',
    thumb,
    width: canvas.width,
    height: canvas.height,
    duration: null,
  }
}

async function prepareVideo(file: File): Promise<PreparedPiece> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    throw new Error(`"${file.name}" pesa ${mb(file.size)} MB. El máximo es ${MAX_FILE_MB} MB: exportalo de nuevo en 1080p desde CapCut.`)
  }
  const base: PreparedPiece = { kind: 'video', file, mime: file.type || 'video/mp4', ext: extOf(file.name, file.type), name: file.name, thumb: null, width: null, height: null, duration: null }
  const url = URL.createObjectURL(file)
  try {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.src = url
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('codec'))
      setTimeout(() => reject(new Error('timeout')), 15000)
    })
    base.width = video.videoWidth || null
    base.height = video.videoHeight || null
    base.duration = Number.isFinite(video.duration) ? video.duration : null
    // Portada: un cuadro de los primeros segundos
    const at = Math.min(1, (base.duration ?? 2) / 3)
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve()
      video.currentTime = at
      setTimeout(resolve, 4000)
    })
    if (video.videoWidth) {
      const canvas = drawScaled(video, video.videoWidth, video.videoHeight, THUMB_SIDE)
      base.thumb = await toBlob(canvas, 'image/jpeg', 0.8)
    }
  } catch {
    // El navegador no puede leer este video (por ej. HEVC en Chrome): se sube igual, sin portada
  } finally {
    URL.revokeObjectURL(url)
  }
  return base
}

export function prepareFile(file: File): Promise<PreparedPiece> {
  if (file.type.startsWith('image/')) return prepareImage(file)
  if (file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name)) return prepareVideo(file)
  return Promise.reject(new Error(`"${file.name}" no es una imagen ni un video`))
}

// ---------------------------------------------------------------------
// Enlaces temporales: se piden en lote y se guardan ~50 minutos
// ---------------------------------------------------------------------

const cache = new Map<string, { url: string; exp: number }>()
const TTL = 50 * 60 * 1000

export async function getPieceUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now()
  const missing = paths.filter((p) => !cache.has(p) || cache.get(p)!.exp < now)
  if (missing.length) {
    const fresh = await api.pieceUrls(missing)
    Object.entries(fresh).forEach(([p, url]) => cache.set(p, { url, exp: now + TTL }))
  }
  return Object.fromEntries(paths.filter((p) => cache.has(p)).map((p) => [p, cache.get(p)!.url]))
}

/** Devuelve los enlaces de las rutas pedidas (se completan a medida que llegan). */
export function usePieceUrls(paths: (string | null | undefined)[]) {
  const list = paths.filter(Boolean) as string[]
  const key = list.join('|')
  const [urls, setUrls] = useState<Record<string, string>>({})
  useEffect(() => {
    let alive = true
    if (!key) return
    getPieceUrls(key.split('|'))
      .then((u) => alive && setUrls(u))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [key])
  return urls
}
