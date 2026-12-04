/** Color fijo por cliente (siempre el mismo para el mismo nombre). */
const TONES = [
  { solid: 'bg-[#18375d] text-white', dot: 'bg-[#18375d]', soft: 'bg-[#18375d]/10 text-[#18375d]' },
  { solid: 'bg-cyan-400 text-[#0b1626]', dot: 'bg-cyan-400', soft: 'bg-cyan-50 text-cyan-800' },
  { solid: 'bg-fuchsia-500 text-white', dot: 'bg-fuchsia-500', soft: 'bg-fuchsia-50 text-fuchsia-700' },
  { solid: 'bg-amber-400 text-[#0b1626]', dot: 'bg-amber-400', soft: 'bg-amber-50 text-amber-800' },
  { solid: 'bg-emerald-500 text-white', dot: 'bg-emerald-500', soft: 'bg-emerald-50 text-emerald-700' },
  { solid: 'bg-violet-600 text-white', dot: 'bg-violet-600', soft: 'bg-violet-50 text-violet-700' },
  { solid: 'bg-rose-500 text-white', dot: 'bg-rose-500', soft: 'bg-rose-50 text-rose-700' },
  { solid: 'bg-[#0b1626] text-white', dot: 'bg-[#0b1626]', soft: 'bg-slate-100 text-slate-700' },
]
export const MEDIADESIGN_TONE = { solid: 'theme-fixed bg-[#0b1626] text-cyan-300', dot: 'bg-cyan-300 ring-1 ring-[#0b1626]', soft: 'bg-slate-100 text-slate-700' }

export function clientTone(name: string | null | undefined) {
  if (!name) return MEDIADESIGN_TONE
  const n = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  return TONES[n % TONES.length]
}
