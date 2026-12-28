import { useCallback, useEffect, useRef, useState } from 'react'

const VIDEO_ID = 'cvde1j2iasc'
const TARGET_VOLUME = 75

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
 * Background YouTube audio ("Zak Azoury - Sent From Above").
 * Attempts autoplay on load and unlocks cleanly on the first tap for iOS/Android browsers.
 */
export default function BackgroundMusic() {
  const hostRef = useRef(null)
  const playerRef = useRef(null)
  const userPausedRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)

  const startPlayback = useCallback(() => {
    const p = playerRef.current
    if (!p) return
    try {
      p.unMute?.()
      p.setVolume?.(TARGET_VOLUME)
      p.playVideo?.()
    } catch {
      // ignore until player is ready
    }
  }, [])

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
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          loop: 1,
          modestbranding: 1,
          playsinline: 1,
          playlist: VIDEO_ID,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            if (cancelled) return
            setReady(true)
            try {
              e.target.setVolume(TARGET_VOLUME)
              e.target.unMute()
              e.target.playVideo()
            } catch {
              // mobile browsers block unmuted autoplay until first tap
            }
          },
          onStateChange: (e) => {
            if (cancelled) return
            const s = e.data
            if (s === YT.PlayerState.PLAYING) {
              setPlaying(true)
              setFailed(false)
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
      try {
        playerRef.current?.destroy?.()
      } catch {
        // ignore cleanup errors
      }
      playerRef.current = null
    }
  }, [])

  // First tap/click anywhere unlocks YouTube audio on mobile browsers if autoplay was blocked.
  useEffect(() => {
    if (!ready || playing || failed) return
    const unlock = (e) => {
      if (e.target?.closest?.('.hud-controls')) return
      if (userPausedRef.current) return
      startPlayback()
    }
    window.addEventListener('click', unlock, { passive: true })
    window.addEventListener('touchend', unlock, { passive: true })
    return () => {
      window.removeEventListener('click', unlock)
      window.removeEventListener('touchend', unlock)
    }
  }, [ready, playing, failed, startPlayback])

  const handleToggle = () => {
    const p = playerRef.current
    if (!p || !ready) return
    if (playing) {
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
      startPlayback()
    }
  }

  return (
    <>
      <div ref={hostRef} className="yt-audio-host" aria-hidden="true" />
      <button
        type="button"
        className={`hud-btn music-btn${!playing && ready && !failed ? ' is-hint' : ''}`}
        onClick={handleToggle}
        aria-label={playing ? 'Pause background music' : 'Play background music'}
        aria-pressed={playing}
        disabled={!ready && !failed}
      >
        <span aria-hidden="true">{playing ? '♫' : '♪'}</span>
        <span>{failed ? 'Music unavailable' : playing ? 'Playing' : 'Music'}</span>
      </button>
    </>
  )
}
