import React, { memo, useEffect, useMemo, useRef, useState } from 'react'
import Plyr, { PlyrProps } from 'plyr-react'
import 'plyr-react/plyr.css'
import './VideoPlayer.css'
import { createSkipGuard } from '@/utils/skipGuard'

interface Video {
  _id?: string
  video?: string
  signedUrl?: string
  url?: string
  description: string
  /** 0–100 from parent (backend) */
  progress?: number
}
interface VideoPlayerProps {
  video: Video
  onVideoComplete: () => void
  onProgress?: (percent: number) => void
  /** College students can go back, but not ahead of what they have watched */
  noSkipping?: boolean
}

/** A lesson watched this far counts as completed, so all of it is open */
const COMPLETED_AT = 95

// Kept outside: the player is built again from the start whenever this object changes
const PLYR_OPTIONS = { autoplay: true }

const LS_KEY = (id: string) => `resume:${id}`

const VideoPlayerBase = ({ video, onVideoComplete, onProgress, noSkipping = false }: VideoPlayerProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<{ plyr?: any } | null>(null)

  const seenFirstFrameRef = useRef(false)
  const resumeTargetRef = useRef<number | null>(null)
  const resumeTriesRef = useRef(0)
  const expectedResumePercentRef = useRef(0)
  const resumeSetRef = useRef(false)
  const samplerRef = useRef<number | null>(null)

  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const guardRef = useRef(createSkipGuard())
  const noticeTimerRef = useRef<number | undefined>(undefined)
  const [skipNotice, setSkipNotice] = useState(false)
  const baseURL = import.meta.env.VITE_API_BASE_URL

  const playerKey = String(video._id || video.url || video.signedUrl || video.video || 'no-video')
  const videoId = String(video._id || video.url || video.signedUrl || video.video || '')

  const isYouTubeUrl = !!video.url && (video.url.includes('youtube.com') || video.url.includes('youtu.be'))
  const isS3Video = !!video.signedUrl
  const isLocalVideo = !!video.video && !video.signedUrl

  const source: PlyrProps['source'] | null = useMemo(() => {
    if (isYouTubeUrl) return { type: 'video', sources: [{ src: video.url!, provider: 'youtube' as const }] }
    if (isS3Video)
      return { type: 'video', title: video.description || 'Course Video', sources: [{ src: video.signedUrl!, type: 'video/mp4', size: 1080 }] }
    if (isLocalVideo)
      return { type: 'video', title: video.description || 'Course Video', sources: [{ src: `${baseURL}/uploads/${video.video}`, type: 'video/mp4', size: 1080 }] }
    return null
  }, [isYouTubeUrl, isS3Video, isLocalVideo, video.url, video.signedUrl, video.video, video.description, baseURL])

  const stopSampler = () => {
    if (samplerRef.current != null) {
      clearInterval(samplerRef.current)
      samplerRef.current = null
    }
  }

  const getResumePercent = (): number => {
    const p1 = typeof video.progress === 'number' ? video.progress : 0
    let p2 = 0
    // Not for college students: the browser may be shared, and it would open what another student watched
    if (videoId && !noSkipping) {
      const raw = localStorage.getItem(LS_KEY(videoId))
      if (raw != null) p2 = Number(raw) || 0
    }
    return Math.min(99, Math.max(p1, p2))
  }

  const computeResumeTarget = (plyr: any) => {
    if (resumeSetRef.current) return // once, so it never moves a video that is already playing
    const d = Number(plyr?.duration) || 0
    expectedResumePercentRef.current = getResumePercent()
    if (d <= 0) return
    resumeSetRef.current = true
    const percent = expectedResumePercentRef.current
    // 1 second more, as the resume point below is never earlier than 0.5 s
    guardRef.current.allowUpTo((video.progress || 0) >= COMPLETED_AT ? d : (percent / 100) * d + 1)
    if (percent > 0) {
      const t = Math.min(Math.max((percent / 100) * d, 0.5), Math.max(d - 0.5, 0.5))
      resumeTargetRef.current = t
      resumeTriesRef.current = 0
    } else {
      resumeTargetRef.current = null
    }
  }

  const ensureSeekSticks = (plyr: any) => {
    if (!plyr) return
    const target = resumeTargetRef.current
    if (target == null) return
    const cur = Number(plyr.currentTime) || 0
    if (Math.abs(cur - target) > 0.5 && resumeTriesRef.current < 20) {
      resumeTriesRef.current += 1
      try { plyr.currentTime = target } catch {}
      try { if (typeof plyr.play === 'function' && (plyr.paused ?? true)) plyr.play().catch(() => {}) } catch {}
      return
    }
    resumeTargetRef.current = null
  }

  // --- NEW: strongest way to hide the loader
  const hideIfPlaying = (plyr: any) => {
    if (!plyr) return
    const ct = Number(plyr.currentTime) || 0
    const ready = Number(plyr?.media?.readyState ?? 0) // 2 = HAVE_CURRENT_DATA
    if (ct > 0.05 || ready >= 2) {
      if (!seenFirstFrameRef.current) seenFirstFrameRef.current = true
      setIsLoading(false)
    }
  }

  const sendBack = (plyr: any) => {
    try { plyr.currentTime = guardRef.current.furthest() } catch {}
    setSkipNotice(true)
    window.clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = window.setTimeout(() => setSkipNotice(false), 3000)
  }

  /** False when the video was moved ahead; it is then put back and nothing is saved. */
  const wasWatched = (plyr: any, at = Number(plyr?.currentTime) || 0): boolean => {
    if (!noSkipping || !(Number(plyr?.duration) > 0)) return true
    if (guardRef.current.reached(at, Number(plyr.speed) || 1, !!plyr.playing)) return true
    sendBack(plyr)
    return false
  }

  // Limit progress emits to once every ~1 s
const lastEmitRef = useRef<number>(0)

const emitProgress = (plyr: any) => {
  if (!plyr) return
  const d = Number(plyr.duration)
  const c = Number(plyr.currentTime)
  if (!isFinite(d) || d <= 0 || !isFinite(c) || c < 0) return
  if (!wasWatched(plyr)) return

  const now = Date.now()
  if (now - lastEmitRef.current < 1000) return
  lastEmitRef.current = now

  hideIfPlaying(plyr)
  ensureSeekSticks(plyr)

  const p = Math.max(0, Math.min(100, (c / d) * 100))
  const rounded = Math.round(p * 10) / 10
  onProgress?.(rounded)

  if (videoId) {
    if (rounded >= 99) localStorage.removeItem(LS_KEY(videoId))
    else if (expectedResumePercentRef.current === 0 || c >= 0.5)
      localStorage.setItem(LS_KEY(videoId), String(rounded))
  }
}


  const startSampler = () => {
    if (samplerRef.current != null) return
    samplerRef.current = window.setInterval(() => {
      const inst = playerRef.current?.plyr
      if (!inst) return
      hideIfPlaying(inst)           // <— hide as soon as we can see frames or time > 0
      ensureSeekSticks(inst)
      emitProgress(inst)
    }, 300)
  }

  useEffect(() => {
    let unbind: (() => void) | null = null
    let tries = 0

    const bind = () => {
      const plyr = playerRef.current?.plyr
      if (plyr && typeof plyr.on === 'function') {
        seenFirstFrameRef.current = false
        resumeSetRef.current = false
        resumeTargetRef.current = null
        resumeTriesRef.current = 0
        expectedResumePercentRef.current = getResumePercent()
        setIsLoading(true)
        setHasError(false)
        stopSampler()

        const onReady = () => { computeResumeTarget(plyr); hideIfPlaying(plyr); startSampler() }
        const onLoadedMetadata = () => { computeResumeTarget(plyr); hideIfPlaying(plyr) }
        const onDurationChange = () => { computeResumeTarget(plyr); hideIfPlaying(plyr) }
        const onLoadedData = () => hideIfPlaying(plyr)
        const onCanPlay = () => hideIfPlaying(plyr)
        const onCanPlayThrough = () => hideIfPlaying(plyr)

        const onPlay = () => { hideIfPlaying(plyr); startSampler() }
        const onPlaying = () => { guardRef.current.restartClock(); hideIfPlaying(plyr); startSampler() }
        const onPause = () => emitProgress(plyr)
        const onSeeking = () => {
          if (noSkipping && Number(plyr.duration) > 0 && !guardRef.current.canSeekTo(Number(plyr.currentTime) || 0)) sendBack(plyr)
        }
        const onSeeked = () => emitProgress(plyr)
        const onTimeUpdate = () => emitProgress(plyr)

        const onWaiting = () => setIsLoading(true)       // show loader when buffering
        const onStalled = () => setIsLoading(true)

        const onEnded = () => {
          // Dragged to the end: go back and carry on from there
          if (!wasWatched(plyr, Number(plyr.duration) || 0)) {
            try { plyr.play()?.catch?.(() => {}) } catch {}
            return
          }
          emitProgress(plyr); stopSampler(); onVideoComplete()
        }
        const onError = () => { setHasError(true); setIsLoading(false); stopSampler() }

        plyr.on('ready', onReady)
        plyr.on('loadedmetadata', onLoadedMetadata)
        plyr.on('durationchange', onDurationChange)
        plyr.on('loadeddata', onLoadedData)
        plyr.on('canplay', onCanPlay)
        plyr.on('canplaythrough', onCanPlayThrough)
        plyr.on('play', onPlay)
        plyr.on('playing', onPlaying)
        plyr.on('pause', onPause)
        plyr.on('seeking', onSeeking)
        plyr.on('seeked', onSeeked)
        plyr.on('timeupdate', onTimeUpdate)
        plyr.on('waiting', onWaiting)
        plyr.on('stalled', onStalled)
        plyr.on('ended', onEnded)
        plyr.on('error', onError)

        // The video may have loaded before the listeners above were added
        computeResumeTarget(plyr)
        if (plyr.playing) startSampler()

        unbind = () => {
          try {
            plyr.off('ready', onReady)
            plyr.off('loadedmetadata', onLoadedMetadata)
            plyr.off('durationchange', onDurationChange)
            plyr.off('loadeddata', onLoadedData)
            plyr.off('canplay', onCanPlay)
            plyr.off('canplaythrough', onCanPlayThrough)
            plyr.off('play', onPlay)
            plyr.off('playing', onPlaying)
            plyr.off('pause', onPause)
            plyr.off('seeking', onSeeking)
            plyr.off('seeked', onSeeked)
            plyr.off('timeupdate', onTimeUpdate)
            plyr.off('waiting', onWaiting)
            plyr.off('stalled', onStalled)
            plyr.off('ended', onEnded)
            plyr.off('error', onError)
          } catch {}
          stopSampler()
        }
        return
      }
      if (tries++ < 60) setTimeout(bind, 50)
      else setIsLoading(false)
    }

    bind()
    return () => { unbind && unbind(); stopSampler(); window.clearTimeout(noticeTimerRef.current) }
  }, [playerKey, onVideoComplete, onProgress, noSkipping])

  if (!source) return null

  return (
    <div className="video-player rounded-3" ref={containerRef} style={{ position: 'relative' }}>
      {/* Loader overlay */}
      <div
        className="video-loader-overlay"
        style={{
          position: 'absolute',
          inset: 0,
          display: isLoading ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 2,
          background: 'rgba(0,0,0,0.35)',
        }}
      >
        <div className="video-loader">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading video...</span>
          </div>
          <p className="mt-2">Loading video...</p>
        </div>
      </div>

      {skipNotice && (
        <div className="video-skip-notice" role="status">
          Please watch the lesson to move ahead. You can go back any time.
        </div>
      )}

      {/* Error overlay */}
      <div
        className="video-error-overlay"
        style={{
          position: 'absolute',
          inset: 0,
          display: hasError ? 'flex' : 'none',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 2,
          background: 'rgba(0,0,0,0.35)',
        }}
      >
        <div className="video-error">
          <div className="text-danger mb-2">
            <i className="fas fa-exclamation-triangle fa-2x" />
          </div>
          <p>Failed to load video. Please try again.</p>
        </div>
      </div>

      <Plyr
        key={playerKey}
        ref={playerRef as any}
        playsInline
        crossOrigin="anonymous"
        controls
        source={source}
        options={PLYR_OPTIONS}
      />
    </div>
  )
}

export default memo(VideoPlayerBase, (prev, next) => {
  const a = String(prev.video._id || prev.video.url || prev.video.signedUrl || prev.video.video || '')
  const b = String(next.video._id || next.video.url || next.video.signedUrl || next.video.video || '')
  return a === b && prev.noSkipping === next.noSkipping
})
