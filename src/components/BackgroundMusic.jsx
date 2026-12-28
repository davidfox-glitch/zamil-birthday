import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'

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
 * Exposes `play()` via ref so the intro "Open your surprise" tap starts audio
 * synchronously inside a real user gesture (works reliably on iOS, Android, and desktop).
 */
const BackgroundMusic = memo(
  forwardRef(function BackgroundMusic({ started }, ref) {
    const hostRef = useRef(null)
    const playerRef = useRef(null)
    const userPausedRef = useRef(false)
    const pendingPlayRef = useRef(false)
    const hasUnlockedRef = useRef(false)
    const [ready, setReady] = useState(false)
    const [playing, setPlaying] = useState(false)
    const [muted, setMuted] = useState(false)
    const [failed, setFailed] = useState(false)

    const syncAudible = useCallback((p) => {
      if (!p) return
      try {
        const isMuted = typeof p.isMuted === 'function' ? p.isMuted() : false
        setMuted(isMuted)
        if (!isMuted) hasUnlockedRef.current = true
      } catch {
        // ignore
      }
    }, [])

    const startWithSound = useCallback(() => {
      userPausedRef.current = false
      pendingPlayRef.current = true
      const p = playerRef.current
      if (!p) return
      try {
        p.unMute?.()
        p.setVolume?.(TARGET_VOLUME)
        p.playVideo?.()
        setMuted(false)
        setFailed(false)
      } catch {
        // will retry in onReady if player is still initializing
      }
    }, [])

    useImperativeHandle(ref, () => ({ play: startWithSound }), [startWithSound])

    useEffect(() => {
      let cancelled = false
      loadYouTubeApi().then((YT) => {
        if (cancelled || !hostRef.current) return
        const mount = document.createElement('div')
        hostRef.current.appendChild(mount)
        playerRef.current = new YT.Player(mount, {
          width: '200',
          height: '200',
          videoId: VIDEO_ID,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            // Single loop mechanism only: handle ENDED via seekTo(0, true) so the iframe never reloads/stutters.
            loop: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return
              const p = e.target
              setReady(true)
              try {
                p.setVolume(TARGET_VOLUME)
                if (pendingPlayRef.current && !userPausedRef.current) {
                  p.unMute()
                  p.playVideo()
                }
              } catch {
                // ignore
              }
            },
            onStateChange: (e) => {
              if (cancelled) return
              const s = e.data
              if (s === YT.PlayerState.PLAYING) {
                pendingPlayRef.current = false
                setPlaying(true)
                setFailed(false)
                syncAudible(e.target)
              } else if (s === YT.PlayerState.BUFFERING) {
                // Do not flip UI or re-trigger playVideo() while buffering mid-song.
                return
              } else if (s === YT.PlayerState.PAUSED) {
                setPlaying(false)
              } else if (s === YT.PlayerState.ENDED) {
                if (userPausedRef.current) return
                try {
                  e.target.seekTo(0, true)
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
        try {
          playerRef.current?.destroy?.()
        } catch {
          // ignore cleanup errors
        }
        playerRef.current = null
      }
    }, [syncAudible])

    // One-time fallback unlock ONLY if the opening tap happened before the YT player was ready.
    useEffect(() => {
      if (!started || !ready || hasUnlockedRef.current || (playing && !muted) || failed) return
      const unlock = (e) => {
        if (e.target?.closest?.('.hud-controls')) return
        if (userPausedRef.current || hasUnlockedRef.current) return
        startWithSound()
      }
      const opts = { capture: true, passive: true }
      window.addEventListener('pointerdown', unlock, opts)
      window.addEventListener('click', unlock, opts)
      return () => {
        window.removeEventListener('pointerdown', unlock, opts)
        window.removeEventListener('click', unlock, opts)
      }
    }, [started, ready, playing, muted, failed, startWithSound])

    const audible = playing && !muted

    const handleToggle = () => {
      const p = playerRef.current
      if (!p || !ready) return
      if (audible) {
        userPausedRef.current = true
        pendingPlayRef.current = false
        try {
          p.pauseVideo?.()
        } catch {
          // ignore
        }
        setPlaying(false)
      } else {
        startWithSound()
      }
    }

    return (
      <>
        <div ref={hostRef} className="yt-audio-host" aria-hidden="true" />
        {started && (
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
        )}
      </>
    )
  })
)

export default BackgroundMusic
