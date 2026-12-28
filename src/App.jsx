import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower } from './utils/petalCoordinates'
import Experience from './components/Experience'
import BackgroundMusic from './components/BackgroundMusic'

// Each word is a span that slides and settles into its place, one after another.
const reveal = (text, start = 0, step = 0.16) =>
  text.split(' ').map((word, i) => (
    <span className="w" key={`${word}-${i}`}>
      <span className="wi" style={{ animationDelay: `${(start + i * step).toFixed(2)}s` }}>
        {word}
      </span>
    </span>
  ))

const skipIntroByUrl = () => new URLSearchParams(window.location.search).has('seek')
const DPR_MOBILE = [1, 1.5]
const DPR_DESKTOP = [1, 2]
const CANVAS_GL = { antialias: false, powerPreference: 'high-performance' }
const CANVAS_CAMERA = { fov: 38, near: 0.05, far: 250, position: [3, 2, 4] }

// Press R (or tap Replay) to replay the growth.
export default function App() {
  const [data, setData] = useState(null)
  const [started, setStarted] = useState(skipIntroByUrl)
  const [introGone, setIntroGone] = useState(skipIntroByUrl)
  const [playId, setPlayId] = useState(0)
  const [showClosing, setShowClosing] = useState(false)
  const [isMobile, setIsMobile] = useState(() => Math.min(window.innerWidth, window.innerHeight) < 700)
  const musicRef = useRef(null)
  const handleReveal = useCallback(() => setShowClosing(true), [])
  const handleStart = useCallback(() => {
    // Must run synchronously inside this tap/click so iOS Safari & Android Chrome allow audio.
    musicRef.current?.play()
    setStarted(true)
  }, [])
  const handleReplay = useCallback(() => {
    setShowClosing(false)
    setPlayId((n) => n + 1)
  }, [])

  useEffect(() => {
    loadFonts().then((stacks) => {
      const atlas = buildAtlas(languages, stacks)
      const small = Math.min(window.innerWidth, window.innerHeight) < 700
      const t0 = performance.now()
      // Keep mobile lush and close to desktop density so petals feel full and velvety.
      const flower = buildFlower(atlas.entries, { density: small ? 0.92 : 1 })
      console.info(`[flower] ${flower.count} sentences · ${flower.languages} languages · ${(performance.now() - t0) | 0} ms`)
      setData({ atlas, flower })
    })
    const onResize = () => setIsMobile(Math.min(window.innerWidth, window.innerHeight) < 700)
    const onKey = (e) => {
      if (e.key === 'r' || e.key === 'R') handleReplay()
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKey)
    }
  }, [handleReplay])

  useEffect(() => {
    if (!started || introGone) return
    const timer = setTimeout(() => setIntroGone(true), 900)
    return () => clearTimeout(timer)
  }, [started, introGone])

  return (
    <>
      <Canvas
        dpr={isMobile ? DPR_MOBILE : DPR_DESKTOP}
        gl={CANVAS_GL}
        camera={CANVAS_CAMERA}
      >
        {/* Mount behind the intro overlay so shaders, mirror FBO, and bloom pre-compile with zero glitch. */}
        {data && (
          <Experience
            key={playId}
            atlas={data.atlas}
            flower={data.flower}
            playId={playId}
            started={started}
            isMobile={isMobile}
            onReveal={handleReveal}
          />
        )}
      </Canvas>
      <div className="hud-controls">
        <BackgroundMusic ref={musicRef} started={started} />
        {started && showClosing && (
          <button type="button" className="hud-btn replay-btn" onClick={handleReplay} aria-label="Replay animation">
            <span aria-hidden="true">↺</span> Replay
          </button>
        )}
      </div>
      {!introGone && (
        <div className={`intro-overlay${started ? ' is-leaving' : ''}`} role="dialog" aria-label="Open birthday card">
          <div className="intro-card">
            <div className="intro-tag">29 December · 12:00 AM</div>
            <h1 className="intro-title">For Zamil</h1>
            <p className="intro-sub">Turn your sound on</p>
            <button type="button" className="intro-btn" onClick={handleStart}>
              <span aria-hidden="true">♪</span> Open your surprise
            </button>
          </div>
        </div>
      )}
      {started && showClosing && (
        <div className="closing">
          <div className="closing-tag">29 December · 12:00 AM</div>
          <h1 className="closing-title">{reveal('Happy Birthday, Zamil', 0.15, 0.26)}</h1>
          <p className="closing-msg">{reveal('The Queen of Spades — a lovely tulip, a little funny, endlessly interesting, and utterly adorable.', 0.95, 0.14)}</p>
        </div>
      )}
    </>
  )
}
