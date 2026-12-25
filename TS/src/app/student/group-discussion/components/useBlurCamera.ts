import { useEffect, useRef, useState } from 'react'
import { ImageSegmenter } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import modelAssetPath from '../assets/selfie_segmenter.tflite?url'
import bgOffice from '../assets/bg-office.webp'
import bgCollege from '../assets/bg-college.webp'
import bgLibrary from '../assets/bg-library.webp'
import bgMeeting from '../assets/bg-meeting.webp'

/**
 * Camera backgrounds for the GD (like Google Meet): none, blur, or a picture.
 *
 * The raw camera is drawn onto a canvas every frame; the canvas stream is what the
 * tiles show and what is sent to the other students. MediaPipe's selfie segmenter
 * (runs in the browser, nothing is uploaded) finds the person; the background is
 * blurred or replaced and the person is drawn sharp on top. Changing the background
 * only changes the drawing, so the outgoing track never changes (no WebRTC
 * renegotiation). Audio tracks are passed through untouched.
 */

export type CamBg = 'none' | 'blur' | 'office' | 'college' | 'library' | 'meeting'
export const CAM_BGS: { id: CamBg; label: string; src?: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'blur', label: 'Blur' },
  { id: 'office', label: 'Office', src: bgOffice },
  { id: 'college', label: 'College', src: bgCollege },
  { id: 'library', label: 'Library', src: bgLibrary },
  { id: 'meeting', label: 'Meeting room', src: bgMeeting },
]
export type BgState = 'off' | 'loading' | 'on' | 'unavailable'

const LOAD_LIMIT_MS = 25000

let segmenterReq: Promise<ImageSegmenter | null> | null = null
const loadSegmenter = () => {
  if (!segmenterReq) {
    segmenterReq = (async () => {
      const fileset = { wasmLoaderPath, wasmBinaryPath }
      const make = (delegate: 'GPU' | 'CPU') =>
        ImageSegmenter.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        })
      try { return await make('GPU') } catch { /* no WebGL: fall back */ }
      return await make('CPU')
    })()
    // never leave students on "Getting ready…": give up after a time limit
    const limit = new Promise<null>((res) => setTimeout(() => res(null), LOAD_LIMIT_MS))
    segmenterReq = Promise.race([segmenterReq, limit]).catch((e) => { console.warn('Camera background unavailable', e); return null })
    segmenterReq.then((s) => { if (!s) segmenterReq = null }) // allow a retry next time
  }
  return segmenterReq
}

const images: Partial<Record<CamBg, HTMLImageElement>> = {}
const bgImage = (id: CamBg) => {
  const src = CAM_BGS.find((b) => b.id === id)?.src
  if (!src) return null
  if (!images[id]) { const im = new Image(); im.decoding = 'async'; im.src = src; images[id] = im }
  return images[id]!
}

// timer in a worker: keeps frames flowing even if the tab is in the background
const tickerUrl = () => URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}'], { type: 'text/javascript' }))

export function useCameraBackground(raw: MediaStream | null, bg: CamBg): { stream: MediaStream | null; state: BgState } {
  const [out, setOut] = useState<MediaStream | null>(null)
  const [state, setState] = useState<BgState>('off')
  const bgRef = useRef(bg)
  bgRef.current = bg

  // load the model when a background is chosen; report its state
  const hasVideo = !!raw?.getVideoTracks().length
  useEffect(() => {
    if (bg === 'none' || !hasVideo) { setState((s) => (s === 'unavailable' ? s : 'off')); return }
    let live = true
    bgImage(bg)
    setState('loading')
    loadSegmenter().then((sg) => { if (live) setState(sg ? 'on' : 'unavailable') })
    return () => { live = false }
  }, [bg, hasVideo])

  useEffect(() => {
    const rawVideo = raw?.getVideoTracks()[0]
    if (!raw || !rawVideo) { setOut(raw); return }

    let alive = true
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.srcObject = new MediaStream([rawVideo])
    video.play().catch(() => {})

    const s = rawVideo.getSettings()
    let W = s.width || 480, H = s.height || 360
    const canvas = document.createElement('canvas')
    canvas.width = W; canvas.height = H
    const ctx = canvas.getContext('2d')!
    const person = document.createElement('canvas')
    const pctx = person.getContext('2d')!
    const maskC = document.createElement('canvas')
    const mctx = maskC.getContext('2d')!
    let maskImg: ImageData | null = null

    const outVideo = canvas.captureStream(20).getVideoTracks()[0]
    const stream = new MediaStream([outVideo, ...raw.getAudioTracks()])
    setOut(stream)

    let seg: ImageSegmenter | null = null
    let asked = false
    let failed = false
    let lastTs = 0

    const resize = () => {
      const w = video.videoWidth, h = video.videoHeight
      if (w && h && (w !== W || h !== H)) { W = w; H = h; canvas.width = W; canvas.height = H }
      if (person.width !== W || person.height !== H) { person.width = W; person.height = H }
    }

    // background layer: blurred camera or a picture (cover-fit)
    const drawBackground = (id: CamBg) => {
      const im = id === 'blur' ? null : bgImage(id)
      if (im && im.complete && im.naturalWidth) {
        const k = Math.max(W / im.naturalWidth, H / im.naturalHeight)
        const iw = im.naturalWidth * k, ih = im.naturalHeight * k
        ctx.drawImage(im, (W - iw) / 2, (H - ih) / 2, iw, ih)
      } else {
        ctx.filter = 'blur(14px)'
        ctx.drawImage(video, -24, -24, W + 48, H + 48) // a little larger so the edges don't fade
        ctx.filter = 'none'
      }
    }

    const drawWithMask = (id: CamBg) => {
      let ok = false
      const ts = Math.max(performance.now(), lastTs + 1)
      lastTs = ts
      seg!.segmentForVideo(video, ts, (res) => {
        const m = res.confidenceMasks?.[0]
        if (!m) return
        const mw = m.width, mh = m.height
        const data = m.getAsFloat32Array()
        if (maskC.width !== mw || maskC.height !== mh || !maskImg) { maskC.width = mw; maskC.height = mh; maskImg = mctx.createImageData(mw, mh) }
        const px = maskImg.data
        for (let i = 0, j = 3; i < data.length; i++, j += 4) {
          // soft edge: < .35 background, > .75 person
          const a = (data[i] - 0.35) / 0.4
          px[j] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255
        }
        mctx.putImageData(maskImg, 0, 0)
        ok = true
      })
      if (!ok) return false
      drawBackground(id)
      // sharp person cut out with the mask
      pctx.globalCompositeOperation = 'copy'
      pctx.drawImage(video, 0, 0, W, H)
      pctx.globalCompositeOperation = 'destination-in'
      pctx.filter = 'blur(2px)'
      pctx.drawImage(maskC, 0, 0, W, H)
      pctx.filter = 'none'
      pctx.globalCompositeOperation = 'source-over'
      ctx.drawImage(person, 0, 0)
      return true
    }

    const frame = () => {
      if (!alive) return
      outVideo.enabled = rawVideo.enabled && rawVideo.readyState === 'live'
      if (video.readyState < 2 || !rawVideo.enabled) return
      resize()
      const id = bgRef.current
      if (id !== 'none' && !failed) {
        if (!seg && !asked) {
          asked = true
          loadSegmenter().then((sg) => { if (!alive) return; seg = sg; if (!sg) failed = true })
        }
        if (seg) {
          try { if (drawWithMask(id)) return } catch { /* plain frame below */ }
        } else {
          // until the model is ready, hide the room with a heavy blur
          ctx.filter = 'blur(18px)'; ctx.drawImage(video, -24, -24, W + 48, H + 48); ctx.filter = 'none'
          return
        }
      }
      ctx.drawImage(video, 0, 0, W, H)
    }

    const url = tickerUrl()
    const ticker = new Worker(url)
    ticker.onmessage = frame
    ticker.postMessage(50)

    return () => {
      alive = false
      ticker.postMessage(0); ticker.terminate(); URL.revokeObjectURL(url)
      outVideo.stop()
      video.pause(); video.srcObject = null
    }
  }, [raw])

  return { stream: out, state }
}
