import { stickerById } from '../components/chat/Stickers'
import type { Message } from './types'
import { formatDuration } from './media'

/** Texto corto de un mensaje para avisos, Inicio y fijados. */
export function messagePreview(m: Message): string {
  const caption = m.body?.trim()
  switch (m.kind) {
    case 'image':
      return caption ? `📷 ${caption}` : '📷 Foto'
    case 'video':
      return caption ? `🎬 ${caption}` : '🎬 Video'
    case 'audio':
      return `🎤 Audio${m.attachment?.duration ? ` (${formatDuration(m.attachment.duration)})` : ''}`
    case 'buzz':
      return `🔔 Zumbido${caption ? `: ${caption}` : ''}`
    case 'sticker':
      return `Sticker ${stickerById(m.attachment?.sticker)?.label ?? ''}`.trim()
    default:
      return m.body
  }
}
