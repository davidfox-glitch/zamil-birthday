import { useCallback, useEffect, useRef, useState } from 'react'

const VIDEO_ID = 'uGE8TewobQs'
const TARGET_VOLUME = 80

let ytApiPromise = null
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (ytApiPromise) return ytApiPromise
  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(window.YT)
    }
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]')
    if (!existing) {
      const s = document.createElement('script')
      s.src = 'https://www.youtube.com/iframe_api'
      s.async = true
      document.head.appendChild(s)
    }
  })
  return ytApiPromise
}

/**
 * Background YouTube audio ("Sent From Above").
 * Attempts immediate unmuted autoplay on load, falls back to muted pre-buffered
 * autoplay if the browser blocks sound, and unmutes on the very first touch/click
 * anywhere (capture phase so OrbitControls/canvas never swallows the gesture).
 */
export default function BackgroundMusic() {
  const hostRef = useRef(null)
  const playerRef = useRef(null)
  const userPausedRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [failed, setFailed] = useState(false)

  const syncAudible = useCallback((p) => {
    if (!p) return
    try {
      const isMuted = typeof p.isMuted === 'function' ? p.isMuted() : false
      setMuted(isMuted)
    } catch {
      // ignore
    }
  }, [])

  const startWithSound = useCallback(() => {
    const p = playerRef.current
    if (!p) return
    try {
      p.unMute?.()
      p.setVolume?.(TARGET_VOLUME)
      p.playVideo?.()
      setMuted(false)
    } catch {
      // ignore until player is ready
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    let fallbackTimer = null
    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return
      const mount = document.createElement('div')
      hostRef.current.appendChild(mount)
      playerRef.current = new YT.Player(mount, {
        width: '200',
        height: '200',
        videoId: VIDEO_ID,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          loop: 1,
          modestbranding: 1,
          mute: 0,
          playsinline: 1,
          playlist: VIDEO_ID,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            if (cancelled) return
            const p = e.target
            setReady(true)
            // First try unmuted autoplay (works whenever the browser allows it).
            try {
              p.setVolume(TARGET_VOLUME)
              p.unMute()
              p.playVideo()
            } catch {
              // ignored — handled by fallback below
            }
            // If browser blocked unmuted autoplay, pre-buffer muted so first touch has instant sound.
            fallbackTimer = setTimeout(() => {
              if (cancelled || userPausedRef.current) return
              try {
                if (p.getPlayerState() !== YT.PlayerState.PLAYING) {
                  p.mute()
                  p.playVideo()
                  setMuted(true)
                } else {
                  syncAudible(p)
                }
              } catch {
                // ignore
              }
            }, 350)
          },
          onStateChange: (e) => {
            if (cancelled) return
            const s = e.data
            if (s === YT.PlayerState.PLAYING) {
              setPlaying(true)
              setFailed(false)
              syncAudible(e.target)
            } else if (s === YT.PlayerState.PAUSED) {
              setPlaying(false)
            } else if (s === YT.PlayerState.ENDED) {
              try {
                e.target.seekTo(0)
                e.target.playVideo()
              } catch {
                setPlaying(false)
              }
            }
          },
          onError: () => {
            if (!cancelled) {
              setFailed(true)
              setPlaying(false)
            }
          },
        },
      })
    })
    return () => {
      cancelled = true
      if (fallbackTimer) clearTimeout(fallbackTimer)
      try {
        playerRef.current?.destroy?.()
      } catch {
        // ignore cleanup errors
      }
      playerRef.current = null
    }
  }, [syncAudible])

  // Unlock sound on the very first interaction anywhere (capture phase avoids canvas swallowing it).
  useEffect(() => {
    const audible = playing && !muted
    if (!ready || audible || failed) return
    const unlock = (e) => {
      if (e.target?.closest?.('.hud-controls')) return
      if (userPausedRef.current) return
      startWithSound()
    }
    const opts = { capture: true, passive: true }
    window.addEventListener('pointerdown', unlock, opts)
    window.addEventListener('touchstart', unlock, opts)
    window.addEventListener('touchend', unlock, opts)
    window.addEventListener('click', unlock, opts)
    window.addEventListener('keydown', unlock, opts)
    return () => {
      window.removeEventListener('pointerdown', unlock, opts)
      window.removeEventListener('touchstart', unlock, opts)
      window.removeEventListener('touchend', unlock, opts)
      window.removeEventListener('click', unlock, opts)
      window.removeEventListener('keydown', unlock, opts)
    }
  }, [ready, playing, muted, failed, startWithSound])

  const audible = playing && !muted

  const handleToggle = () => {
    const p = playerRef.current
    if (!p || !ready) return
    if (audible) {
      userPausedRef.current = true
      try {
        p.pauseVideo?.()
      } catch {
        // ignore
      }
      setPlaying(false)
    } else {
      userPausedRef.current = false
      setFailed(false)
      startWithSound()
    }
  }

  return (
    <>
      <div ref={hostRef} className="yt-audio-host" aria-hidden="true" />
      <button
        type="button"
        className={`hud-btn music-btn${!audible && ready && !failed ? ' is-hint' : ''}`}
        onClick={handleToggle}
        aria-label={audible ? 'Pause background music' : 'Turn on background music'}
        aria-pressed={audible}
        disabled={!ready && !failed}
      >
        <span aria-hidden="true">{audible ? '♫' : '♪'}</span>
        <span>{failed ? 'Music unavailable' : audible ? 'Playing' : 'Music'}</span>
      </button>
    </>
  )
}
