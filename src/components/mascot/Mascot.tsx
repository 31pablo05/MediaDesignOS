import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getMascotPrefs, setMascotPrefs, useMascotPrefs, type MascotSay } from '../../lib/mascot'
import { useApp } from '../../state/store'
import { openAssistant } from '../assistant/Assistant'
import { Icon } from '../ui'
import { CLIPS, clipsSupported, PetArt, PETS, type ClipId, type Mood } from './Pets'

// (se puede acortar para probar con localStorage 'mdos-mascot-sleep-ms')
const IDLE_TO_SLEEP_MS = Number(localStorage.getItem('mdos-mascot-sleep-ms')) || 3 * 60 * 1000
const SIZE_DESKTOP = 104
const SIZE_MOBILE = 54

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/**
 * El compañero que vive abajo a la derecha, al estilo Clippy:
 * los gatos saludan, se lavan, se duermen y se estiran con videos; avisa lo nuevo
 * y al tocarlo abre el asistente. Monitorcito (dibujo) se anima por CSS y pasea.
 */
export default function Mascot() {
  const prefs = useMascotPrefs()
  const { me } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const [mood, setMood] = useState<Mood>('idle')
  const [bubble, setBubble] = useState<MascotSay | null>(null)
  const [x, setX] = useState(0) // corrimiento hacia la izquierda, en px
  const xRef = useRef(0)
  const [facingLeft, setFacingLeft] = useState(false)
  const [hearts, setHearts] = useState<number[]>([])
  const [mobile, setMobile] = useState(() => window.innerWidth < 640)
  const lastActivity = useRef(Date.now())
  const moodTimer = useRef<number>(0)
  const bubbleTimer = useRef<number>(0)
  const thinking = useRef(false)
  const clickTimer = useRef<number>(0)
  const [clip, setClip] = useState<ClipId | null>(null)
  const [hold, setHold] = useState(false) // "dormir" se queda acurrucado hasta que haya actividad
  const clipRef = useRef<ClipId | null>(null)
  clipRef.current = clip
  // Arrastrar: posición mientras se mueve (después se guarda en las preferencias)
  const [dragPos, setDragPos] = useState<{ right: number; bottom: number } | null>(null)
  const drag = useRef<{ id: number; x: number; y: number; right: number; bottom: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  const name = PETS.find((p) => p.id === prefs.pet)?.name ?? ''
  const isCat = prefs.pet !== 'monitorcito'
  const hasClips = isCat && clipsSupported
  /** Reproduce un video del gato (si hay y no está pasando otro) */
  const play = useCallback(
    (c: ClipId) => {
      if (!hasClips || clipRef.current || prefs.pet === 'monitorcito' || !CLIPS[prefs.pet].includes(c)) return false
      clipRef.current = c
      setClip(c)
      return true
    },
    [hasClips, prefs.pet],
  )

  const setMoodFor = useCallback((m: Mood, ms: number) => {
    clearTimeout(moodTimer.current)
    setMood(m)
    moodTimer.current = window.setTimeout(() => setMood(thinking.current ? 'think' : 'idle'), ms)
  }, [])

  const say = useCallback(
    (s: MascotSay) => {
      clearTimeout(bubbleTimer.current)
      setBubble(s)
      if (!(s.mood === 'happy' && play('contento'))) setMoodFor(s.mood ?? 'talk', Math.min(2600, (s.seconds ?? 8) * 1000))
      bubbleTimer.current = window.setTimeout(() => setBubble(null), (s.seconds ?? 8) * 1000)
    },
    [setMoodFor, play],
  )

  // Tamaño de pantalla
  useEffect(() => {
    const onResize = () => {
      setMobile(window.innerWidth < 640)
      setViewport({ w: window.innerWidth, h: window.innerHeight })
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Saludo al abrir la app (en el celu no, para no tapar la pantalla chica)
  useEffect(() => {
    if (!prefs.visible || window.innerWidth < 640) return
    const h = new Date().getHours()
    const hello = h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'
    const t = window.setTimeout(() => {
      const waving = play('saludo')
      if (waving) clipRef.current = 'saludo' // para que el globo no dispare otro video encima
      say({ text: `${hello}, ${me.name} 👋 Tocame si necesitás algo.`, mood: waving ? 'idle' : 'happy', seconds: 6 })
    }, 1200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.visible, prefs.pet])

  // Mensajes desde el resto de la app (canal, avisos, resumen del día)
  useEffect(() => {
    const onSay = (e: Event) => {
      lastActivity.current = Date.now()
      say((e as CustomEvent<MascotSay>).detail)
    }
    const onThink = (e: Event) => {
      thinking.current = (e as CustomEvent<boolean>).detail
      setMood((m) => (thinking.current ? 'think' : m === 'think' ? 'idle' : m))
    }
    window.addEventListener('mdos-mascot-say', onSay)
    window.addEventListener('mdos-mascot-think', onThink)
    return () => {
      window.removeEventListener('mdos-mascot-say', onSay)
      window.removeEventListener('mdos-mascot-think', onThink)
    }
  }, [say])

  // Se duerme sin actividad (se acuesta y se acurruca) y al volver se despierta estirándose
  useEffect(() => {
    const wake = () => {
      const wasAsleep = Date.now() - lastActivity.current > IDLE_TO_SLEEP_MS
      lastActivity.current = Date.now()
      if (!wasAsleep) return
      if (clipRef.current === 'dormir') {
        setHold(false)
        clipRef.current = null
        setMood('idle')
        if (!play('estirarse')) setClip(null)
      } else setMoodFor('surprised', 900)
    }
    const tick = window.setInterval(() => {
      if (Date.now() - lastActivity.current > IDLE_TO_SLEEP_MS && !clipRef.current && !thinking.current) {
        if (play('dormir')) setHold(true)
        setMood((m) => (m === 'idle' ? 'sleep' : m))
      }
    }, 5000)
    window.addEventListener('pointermove', wake)
    window.addEventListener('keydown', wake)
    return () => {
      clearInterval(tick)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [setMoodFor, play])

  // De vez en cuando se lava (si está quieto y despierto)
  useEffect(() => {
    if (!hasClips || !prefs.visible) return
    const timer = window.setInterval(() => {
      const awake = Date.now() - lastActivity.current < IDLE_TO_SLEEP_MS
      if (awake && !document.hidden && !thinking.current && Math.random() < 0.5) play('lavarse')
    }, 110_000)
    return () => clearInterval(timer)
  }, [hasClips, prefs.visible, play])

  // Paseos de vez en cuando
  useEffect(() => {
    if (!prefs.walk || mobile || !prefs.visible || isCat) {
      xRef.current = 0
      setX(0)
      return
    }
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(walk, 35000 + Math.random() * 50000)
    }
    const walk = () => {
      const asleep = Date.now() - lastActivity.current > IDLE_TO_SLEEP_MS
      if (asleep || document.hidden || thinking.current || clipRef.current) return schedule()
      const cur = xRef.current
      const fromRight = getMascotPrefs().pos?.right ?? 24
      const max = Math.max(0, Math.min(window.innerWidth - fromRight - 300, 720))
      let target = Math.round(Math.random() * max)
      if (Math.abs(target - cur) < 80) target = cur > max / 2 ? 0 : max
      const distance = Math.abs(target - cur)
      setFacingLeft(target > cur)
      clearTimeout(moodTimer.current)
      setMood('walk')
      xRef.current = target
      setX(target)
      moodTimer.current = window.setTimeout(() => {
        setMood('idle')
        setFacingLeft(false)
      }, (distance / 110) * 1000)
      schedule()
    }
    schedule()
    return () => clearTimeout(timer)
  }, [prefs.walk, prefs.visible, mobile, isCat])

  if (!prefs.visible) return null
  // En el celu, en el Canal, molestaría sobre la caja de escribir
  if (mobile && location.pathname === '/canal') return null

  const size = mobile ? SIZE_MOBILE : SIZE_DESKTOP
  const distance = Math.abs(x)
  const boxW = isCat ? size * 1.25 : size
  const boxH = isCat ? size * 1.15 : size * 1.03
  /** que no se salga de la pantalla (por si cambió el tamaño de la ventana) */
  const clamp = (p: { right: number; bottom: number }) => ({
    right: Math.round(Math.min(Math.max(4, p.right), Math.max(4, viewport.w - boxW - 4))),
    bottom: Math.round(Math.min(Math.max(4, p.bottom), Math.max(4, viewport.h - boxH - 4))),
  })
  const pos = dragPos ?? (prefs.pos ? clamp(prefs.pos) : null)
  // con el gato arriba el globo va abajo; con el gato a la izquierda el globo se abre hacia la derecha
  const nearTop = !!pos && pos.bottom + boxH > viewport.h - 170
  const nearLeft = !!pos && viewport.w - pos.right - boxW < 220

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    const r = e.currentTarget.getBoundingClientRect()
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, right: viewport.w - r.right, bottom: viewport.h - r.bottom, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 6) return // un toque no es arrastrar
      d.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
      // el corrimiento del paseo pasa a ser parte de la posición nueva
      xRef.current = 0
      setX(0)
    }
    lastActivity.current = Date.now()
    setDragPos(clamp({ right: d.right - dx, bottom: d.bottom - dy }))
  }
  const onPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    justDragged.current = true // que soltar no cuente como clic
    setTimeout(() => (justDragged.current = false), 50)
    const p = clamp({ right: d.right - (e.clientX - d.x), bottom: d.bottom - (e.clientY - d.y) })
    setMascotPrefs({ pos: p })
    setDragPos(null)
  }
  const dragging = !!dragPos
  const pet = () => {
    lastActivity.current = Date.now()
    setHearts((h) => [...h, Date.now()])
    setTimeout(() => setHearts((h) => h.slice(1)), 1500)
    play('contento')
    say({ text: isCat ? pick(['Prrrrr… 💕', 'Mrrrau 😻', '*ronronea fuerte*', 'Más mimos, porfa']) : pick(['¡Bip bup! 💙', 'Gracias, me hacía falta un reinicio', '*zumbido feliz*']), mood: 'happy', seconds: 3 })
  }

  return (
    <div
      // el gato queda fijo en su lugar; el globo va aparte (arriba o abajo, hacia un lado u otro) sin moverlo
      className={`pointer-events-none fixed z-30 ${pos ? '' : 'bottom-3 right-3 sm:bottom-5 sm:right-6'}`}
      style={{
        ...(pos ? { right: pos.right, bottom: pos.bottom } : null),
        transform: `translateX(-${x}px)`,
        transition: dragging ? 'none' : mood === 'walk' ? `transform ${Math.max(0.6, distance / 110)}s linear` : 'transform 0.6s ease-out',
      }}
    >
      {bubble && (
        <div className={`pet-bubble pointer-events-auto absolute ${nearTop ? 'top-full mt-2' : 'bottom-full mb-2'} ${nearLeft ? 'left-0' : 'right-0'} w-max max-w-[210px] rounded-2xl sm:max-w-[260px] border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-snug text-slate-800 shadow-xl`}>
          <button
            onClick={() => {
              if (bubble.to) navigate(bubble.to)
              else openAssistant()
              setBubble(null)
            }}
            className="text-left"
          >
            {bubble.text}
          </button>
          <button onClick={() => setBubble(null)} className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-slate-200 text-slate-600 hover:bg-slate-300" aria-label="Cerrar globo">
            <Icon name="x" size={11} />
          </button>
          <span
            className={`absolute h-3 w-3 border-slate-200 bg-white ${nearTop ? '-top-1.5 rotate-[225deg]' : '-bottom-1.5 rotate-45'} border-b border-r ${nearLeft ? 'left-8' : 'right-8'}`}
          />
        </div>
      )}

      <div className="group pointer-events-auto relative" style={{ width: boxW, height: boxH }}>
        {mood === 'sleep' && (
          <div className="pointer-events-none absolute -top-2 left-1/2 text-sm font-bold text-cyan-500">
            <span className="pet-z absolute">z</span>
            <span className="pet-z absolute left-2 text-xs" style={{ animationDelay: '0.8s' }}>
              z
            </span>
          </div>
        )}
        {hearts.map((h, i) => (
          <span key={h} className="pet-heart pointer-events-none absolute -top-3 text-lg" style={{ left: `${30 + i * 12}%` }}>
            {isCat ? '💕' : '💙'}
          </span>
        ))}
        <button
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            drag.current = null
            setDragPos(null)
          }}
          onClick={() => {
            if (justDragged.current) return
            // se espera un instante por si es doble clic (mimos)
            clearTimeout(clickTimer.current)
            clickTimer.current = window.setTimeout(() => {
              lastActivity.current = Date.now()
              setMoodFor('happy', 1100)
              openAssistant()
            }, 260)
          }}
          onDoubleClick={() => {
            clearTimeout(clickTimer.current)
            pet()
          }}
          className={`block h-full w-full touch-none select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'} drop-shadow-[0_8px_14px_rgba(2,6,23,0.28)] ${isCat ? '' : `pet-mood-${mood}`}`}
          // Los gatos miran hacia la derecha en la ilustración: quieto mira hacia la app (izquierda)
          style={{ transform: (isCat ? !(mood === 'walk' && !facingLeft) : facingLeft) ? 'scaleX(-1)' : undefined }}
          title={`${name}: tocame para preguntar · doble clic para mimos · arrastrame para cambiarme de lugar`}
          aria-label={`Abrir el asistente (${name})`}
        >
          <PetArt pet={prefs.pet} mood={mood} clip={clip} hold={hold} onClipEnd={() => setClip(null)} />
        </button>
        <button
          onClick={() => setMascotPrefs({ visible: false })}
          className="absolute -left-1 -top-1 hidden h-5 w-5 place-items-center rounded-full bg-slate-700/80 text-white group-hover:grid"
          title={`Esconder a ${name} (se vuelve a mostrar desde Configuración)`}
          aria-label="Esconder compañero"
        >
          <Icon name="x" size={11} />
        </button>
      </div>
    </div>
  )
}
