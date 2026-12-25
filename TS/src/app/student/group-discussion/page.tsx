/* Group Discussion (GD): live practice with other students of the same college.
   A student hosts a GD with 3 or 5 seats; online students join; empty seats are
   filled by "Chitti" (AI). Two rounds, one timed turn per person per round.
   Live part: socket.io (backend src/gd/gdHub.js) + browser-to-browser video. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { io, type Socket } from 'socket.io-client'
import {
  FaUsers, FaRobot, FaMicrophone, FaMicrophoneSlash, FaVideo, FaVideoSlash, FaPhoneSlash, FaPlay, FaCrown,
  FaSpinner, FaCheck, FaClock, FaHistory, FaChevronRight, FaExclamationTriangle, FaUserPlus, FaRegCheckCircle,
  FaTrophy, FaChartBar, FaCommentDots, FaTimes, FaArrowUp, FaArrowDown, FaComments, FaFileAlt,
  FaBolt, FaHeadphones, FaBookOpen, FaUserFriends, FaStopwatch, FaPlus, FaEnvelope, FaSearch, FaLock,
} from 'react-icons/fa'
import PageMetaData from '@/components/PageMetaData'
import { useAuthContext } from '@/context/useAuthContext'
import { useGdCall } from './components/useGdCall'
import { useCameraBackground, CAM_BGS, type CamBg } from './components/useBlurCamera'
import { MdBlurOn, MdBlurOff } from 'react-icons/md'
import GdResults from './components/GdResults'
import GdPaywall, { buyGd, SINGLE_GD_PRICE, type GdPlan } from './components/GdPaywall'
import { PageLoading } from '@/components/ModulePaywall'
import ChittiAvatar, { type ChittiAvatarHandle } from './components/ChittiAvatar'

type Member = { userId: string; name: string; isAi: boolean; isHost: boolean; left: boolean; connected: boolean; cam: boolean; mic: boolean }
type Room = {
  id: string; seats: number; topic: { title: string; category: string }
  status: 'waiting' | 'prep' | 'live' | 'evaluating' | 'done' | 'closed'
  hostUserId: string; turnSeconds: number; rounds: number; members: Member[]
  plan: { round: number; order: number; userId: string }[]
  turnIdx: number; currentUserId: string | null; turnEndsAt: number | null; phaseEndsAt: number | null
  aiThinking: boolean; transcripts: { turnIdx: number; userId: string; text: string }[]
  sessionId: string | null; serverNow: number
  private?: boolean; global?: boolean; invites?: { userId: string; name: string; status: 'pending' | 'declined' | 'joined' }[]
}
type Invite = { roomId: string; hostName: string; college?: string; topic: { title: string; category: string }; seats: number; filled: number }
type OnlineUser = { userId: string; name: string; ready: boolean; inGD: boolean; college?: string; otherCollege?: boolean; openAll?: boolean }
type LobbyItem = { id: string; seats: number; filled: number; hostName: string; members: string[]; topic: { title: string; category: string }; createdAt: number; college?: string; global?: boolean }
type Hello = { userId: string; name: string; iceServers: RTCIceServer[]; seatOptions: number[]; turnSeconds: number; rounds: number; prepSeconds: number; lobby: LobbyItem[]; online?: OnlineUser[]; openAll?: boolean; college?: string; room: Room | null }
type Stats = {
  total: number; completed: number; completionPct: number; avgScore: number | null; scoreChange: number | null
  communicationPct: number | null; communicationChange: number | null; skills: Record<string, number | null>
}
type HistoryItem = { _id: string; topic: { title: string; category: string }; seats: number; createdAt: string; overall: number | null; others: string[] }

const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

function VideoTile({ stream, muted, mirror }: { stream: MediaStream | null; muted?: boolean; mirror?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => { if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream }, [stream])
  return <video ref={ref} autoPlay playsInline muted={muted} className={mirror ? 'is-mirror' : ''} />
}

export default function GroupDiscussionPage() {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const token = user?.token as string | undefined

  const [socket, setSocket] = useState<Socket | null>(null)
  const [hello, setHello] = useState<Hello | null>(null)
  const [connErr, setConnErr] = useState<string | null>(null)
  const [lobby, setLobby] = useState<LobbyItem[]>([])
  const [online, setOnline] = useState<OnlineUser[]>([])
  const [invitesIn, setInvitesIn] = useState<Invite[]>([])
  const [showInvite, setShowInvite] = useState(false)
  const [inviteSel, setInviteSel] = useState<string[]>([])
  const [inviteQ, setInviteQ] = useState('')
  // also meet students of other colleges (remembered on this device)
  const [openAll, setOpenAll] = useState(() => { try { return localStorage.getItem('gd-open-all') === '1' } catch { return false } })
  const [room, setRoom] = useState<Room | null>(null)
  const [clockSkew, setClockSkew] = useState(0) // server time - my time
  const [tick, setTick] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [seats, setSeats] = useState(3)
  const [viewSession, setViewSession] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [chittiLine, setChittiLine] = useState<{ userId: string; text: string; turnIdx: number; at: number; shown: number } | null>(null)
  const [uploading, setUploading] = useState(false)
  // live captions per turn (browser speech-to-text); replaced by the AI text when the turn ends
  const [live, setLive] = useState<Record<number, { userId: string; text: string }>>({})
  const [stats, setStats] = useState<Stats | null>(null)
  const [showJoin, setShowJoin] = useState(false)
  const [trTab, setTrTab] = useState<'live' | 'timeline'>('live')
  const [recentSel, setRecentSel] = useState<string | null>(null)
  // live GD fills the page (not browser full screen): lock the page behind it
  const inGd = !!room && room.status !== 'done' && room.status !== 'closed'
  useEffect(() => {
    if (!inGd) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [inGd])
  // full-screen join window: lock the page behind it, Esc closes it
  useEffect(() => {
    if (!showJoin) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowJoin(false) }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [showJoin])

  // camera + microphone
  const [local, setLocal] = useState<MediaStream | null>(null)
  const [mediaErr, setMediaErr] = useState<string | null>(null)
  const [camOn, setCamOn] = useState(true)
  const [micOn, setMicOn] = useState(true)
  const [level, setLevel] = useState(0)
  // camera background like Google Meet (remembered on this device; blur by default)
  const [camBg, setCamBg] = useState<CamBg>(() => (CAM_BGS.some((b) => b.id === localStorage.getItem('gd-cam-bg')) ? localStorage.getItem('gd-cam-bg') as CamBg : 'blur'))
  useEffect(() => { localStorage.setItem('gd-cam-bg', camBg) }, [camBg])
  const [showBgMenu, setShowBgMenu] = useState(false)
  const { stream: cam, state: bgState } = useCameraBackground(local, camBg)
  // Join window loading screen: camera, background and GD server
  const hasCam = !!local?.getVideoTracks().length
  const loadSteps: [string, boolean][] = [
    ['Camera & microphone', !!local],
    ['Background', !!local && (camBg === 'none' || !hasCam || bgState === 'on' || bgState === 'unavailable')],
    ['Connecting to the GD server', !!hello || !!connErr],
  ]
  const joinLoading = showJoin && loadSteps.some(([, done]) => !done)
  const bgPicker = (
    <div className="bgp">
      <div className="bgp-grid">
        {CAM_BGS.map((b) => (
          <button key={b.id} type="button" className={`bgp-item${camBg === b.id ? ' is-on' : ''}`} onClick={() => setCamBg(b.id)} disabled={b.id !== 'none' && bgState === 'unavailable'} title={b.label} aria-pressed={camBg === b.id}>
            {b.src ? <img src={b.src} alt="" /> : <span className={`bgp-plain${b.id === 'blur' ? ' is-blur' : ''}`}>{b.id === 'blur' ? <MdBlurOn /> : <MdBlurOff />}</span>}
            <small>{b.label}</small>
          </button>
        ))}
      </div>
      <small className="bgp-note">{bgState === 'unavailable' ? 'Backgrounds are not supported on this device: your camera is shown as it is.' : camBg !== 'none' && bgState === 'loading' ? 'Getting ready… (first time takes a few seconds)' : 'Only you are shown clearly; the background stays private.'}</small>
    </div>
  )

  const me = hello?.userId || null

  // tell the college who is ready (Join window open); re-sent after a reconnect
  useEffect(() => {
    try { localStorage.setItem('gd-open-all', openAll ? '1' : '0') } catch { /* private mode */ }
    if (!socket) return
    const send = () => socket.emit('gd:prefs', { openAll })
    send()
    socket.on('connect', send)
    return () => { socket.off('connect', send) }
  }, [socket, openAll])
  useEffect(() => {
    if (!socket) return
    const send = () => socket.emit('gd:ready', { ready: showJoin })
    send()
    socket.on('connect', send)
    return () => { socket.off('connect', send) }
  }, [socket, showJoin])

  /* ---------- connect to the GD hub ---------- */
  useEffect(() => {
    if (!token) return
    const s = io(baseURL, { path: '/gd-socket', auth: { token }, reconnectionDelayMax: 4000 })
    s.on('connect_error', (e) => setConnErr(e.message || 'Could not connect to the GD server'))
    s.on('connect', () => setConnErr(null))
    s.on('gd:hello', (h: Hello) => { setHello(h); setLobby(h.lobby); setOnline(h.online || []); if (h.room) applyRoom(h.room) })
    s.on('gd:lobby', (l: LobbyItem[]) => setLobby(l))
    s.on('gd:online', (o: OnlineUser[]) => setOnline(o))
    s.on('gd:invited', (v: Invite) => setInvitesIn((l) => [v, ...l.filter((x) => x.roomId !== v.roomId)]))
    s.on('gd:invite-cancel', ({ roomId }: { roomId: string }) => setInvitesIn((l) => l.filter((x) => x.roomId !== roomId)))
    s.on('gd:state', (r: Room) => applyRoom(r))
    s.on('gd:notice', ({ text }: { text: string }) => flash(text))
    s.on('gd:peer-joined', ({ name }: { name: string }) => flash(`${name} joined`))
    setSocket(s)
    return () => { s.disconnect() }
  }, [token, baseURL]) // eslint-disable-line react-hooks/exhaustive-deps

  const applyRoom = (r: Room) => { setClockSkew(r.serverNow - Date.now()); setRoom(r) }
  const noticeTimer = useRef<number>()
  const flash = (t: string) => { setNotice(t); window.clearTimeout(noticeTimer.current); noticeTimer.current = window.setTimeout(() => setNotice(null), 4000) }

  // countdown refresh
  useEffect(() => { const t = window.setInterval(() => setTick((n) => n + 1), 500); return () => window.clearInterval(t) }, [])

  // past GDs
  const loadHistory = () => {
    if (!token) return
    const h = { headers: { Authorization: `Bearer ${token}` } }
    fetch(`${baseURL}/api/student/gd/history`, h).then((r) => r.json()).then((d) => d.success && setHistory(d.items)).catch(() => {})
    fetch(`${baseURL}/api/student/gd/stats`, h).then((r) => r.json()).then((d) => d.success && setStats(d.stats)).catch(() => {})
    loadQuota() // eslint-disable-line @typescript-eslint/no-use-before-define
  }
  useEffect(loadHistory, [token, baseURL]) // eslint-disable-line react-hooks/exhaustive-deps

  // paid module: access + monthly limit, and the plan prices (admin can change them)
  type Plan = GdPlan
  const [quota, setQuota] = useState<{ access: boolean; limit: number; used: number; bonus?: number; remaining: number } | null>(null)
  const [prices, setPrices] = useState<Record<Plan, number>>({ '6months': 29900, '12months': 49900 })
  const [buying, setBuying] = useState(false)
  const [quotaChecked, setQuotaChecked] = useState(false) // a failed check still ends the loading screen; the server enforces access
  const loadQuota = () => {
    if (!token) return
    const h = { headers: { Authorization: `Bearer ${token}` } }
    fetch(`${baseURL}/api/student/gd/quota`, h).then((r) => r.json()).then((d) => d.success && setQuota(d.quota)).catch(() => {}).finally(() => setQuotaChecked(true))
    fetch(`${baseURL}/api/student/module-access`, h).then((r) => r.json()).then((d) => {
      const p = d?.modules?.groupDiscussion?.plans
      if (p) setPrices({ '6months': p['6months'] ?? 29900, '12months': p['12months'] ?? 49900 })
    }).catch(() => {})
  }
  const canJoin = !!quota && quota.remaining > 0

  // buy a 6/12-month plan or one GD (₹14), then reload the quota
  const buy = (kind: 'plan' | 'single', plan?: Plan) => {
    if (!token || buying) return
    setBuying(true)
    buyGd({ baseURL, token, user, kind, plan })
      .then((ok) => { if (ok) { flash(kind === 'single' ? '1 Group Discussion added. Join one now!' : 'Group Discussion unlocked. Enjoy your GDs!'); loadQuota() } })
      .catch((e) => flash(e.message))
      .finally(() => setBuying(false))
  }

  /* ---------- camera / mic ---------- */
  // camera + mic run only while the Join window is open or the student is in a GD
  const mediaReq = useRef<Promise<MediaStream> | null>(null)
  const wantMedia = useRef(false)
  const startMedia = (): Promise<MediaStream> => {
    if (local) return Promise.resolve(local)
    if (!mediaReq.current) mediaReq.current = openMedia().then((s) => {
      mediaReq.current = null
      if (!wantMedia.current) { s.getTracks().forEach((t) => t.stop()); return s }
      setLocal(s); return s
    })
    return mediaReq.current
  }
  const openMedia = async (): Promise<MediaStream> => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: { width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { max: 20 } },
      })
      setMediaErr(null); setCamOn(true)
      return s
    } catch {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
        setCamOn(false); setMediaErr('Camera not available: others will see your initials.')
        return s
      } catch {
        const s = new MediaStream()
        setMediaErr('Microphone and camera are blocked. Allow them in the browser (padlock icon near the address bar), or you cannot speak in the GD.')
        return s
      }
    }
  }
  const needMedia = showJoin || (!!room && ['waiting', 'prep', 'live'].includes(room.status))
  useEffect(() => {
    wantMedia.current = needMedia
    if (needMedia) startMedia()
    else if (local) { local.getTracks().forEach((t) => t.stop()); setLocal(null) }
  }, [needMedia]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { local?.getTracks().forEach((t) => t.stop()) }, [local])

  // mic level meter
  useEffect(() => {
    const track = local?.getAudioTracks()[0]
    if (!track) return
    const ctx = new AudioContext()
    const src = ctx.createMediaStreamSource(new MediaStream([track]))
    const an = ctx.createAnalyser(); an.fftSize = 512; src.connect(an)
    const buf = new Uint8Array(an.fftSize)
    let raf = 0
    const loop = () => { an.getByteTimeDomainData(buf); let p = 0; for (const v of buf) p = Math.max(p, Math.abs(v - 128)); setLevel(track.enabled ? Math.min(1, p / 60) : 0); raf = requestAnimationFrame(loop) }
    loop()
    return () => { cancelAnimationFrame(raf); ctx.close().catch(() => {}) }
  }, [local])

  const myTurn = room?.status === 'live' && room.currentUserId === me
  const freeTalk = room?.status === 'waiting' // chat freely while waiting
  const micAllowed = !!room && (freeTalk || myTurn)

  // the mic is only open on your own turn (and while waiting)
  useEffect(() => {
    local?.getAudioTracks().forEach((t) => (t.enabled = micAllowed && micOn))
    local?.getVideoTracks().forEach((t) => (t.enabled = camOn))
    if (room) socket?.emit('gd:media', { cam: camOn && !!local?.getVideoTracks().length, mic: micAllowed && micOn })
  }, [micAllowed, micOn, camOn, local, room?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- record my turns and send them for text ---------- */
  const rec = useRef<{ r: MediaRecorder; chunks: Blob[]; turnIdx: number } | null>(null)
  useEffect(() => {
    if (!myTurn || !room || !local?.getAudioTracks().length) return
    if (rec.current?.turnIdx === room.turnIdx) return
    try {
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || ''
      const r = new MediaRecorder(new MediaStream(local.getAudioTracks()), mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined)
      const chunks: Blob[] = []
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      r.start(1000)
      rec.current = { r, chunks, turnIdx: room.turnIdx }
    } catch (e) { console.error('GD recorder', e) }
  }, [myTurn, room?.turnIdx, local]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!socket) return
    const onTurnEnd = ({ turnIdx, userId }: { turnIdx: number; userId: string }) => {
      if (userId !== me || !rec.current || rec.current.turnIdx !== turnIdx) return
      const { r, chunks } = rec.current
      const roomId = room?.id
      rec.current = null
      r.onstop = () => {
        const blob = new Blob(chunks, { type: r.mimeType || 'audio/webm' })
        const fd = new FormData()
        fd.append('roomId', roomId || ''); fd.append('turnIdx', String(turnIdx)); fd.append('audio', blob, 'turn.webm')
        setUploading(true)
        fetch(`${baseURL}/api/student/gd/turn-audio`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd })
          .catch(() => flash('Your turn could not be uploaded.'))
          .finally(() => setUploading(false))
      }
      try { r.stop() } catch { /* already stopped */ }
    }
    socket.on('gd:turn-end', onTurnEnd)
    return () => { socket.off('gd:turn-end', onTurnEnd) }
  }, [socket, me, room?.id, token, baseURL]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- live captions of my own turn (Chrome / Edge speech-to-text) ---------- */
  useEffect(() => {
    if (!myTurn || !room || !socket) return
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) return
    const turnIdx = room.turnIdx
    let finalText = ''
    let stopped = false
    let lastSent = 0
    let pending: number | undefined
    const rec = new SR()
    rec.lang = 'en-IN'
    rec.continuous = true
    rec.interimResults = true
    const publish = (text: string) => {
      setLive((l) => ({ ...l, [turnIdx]: { userId: me as string, text } }))
      // send to the others at most ~3 times a second
      window.clearTimeout(pending)
      const wait = Math.max(0, 350 - (Date.now() - lastSent))
      pending = window.setTimeout(() => { lastSent = Date.now(); socket.emit('gd:live', { turnIdx, text }) }, wait)
    }
    rec.onresult = (e: any) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) finalText += (finalText ? ' ' : '') + t.trim()
        else interim += t
      }
      publish((finalText + (interim ? ' ' + interim.trim() : '')).trim())
    }
    // Chrome stops listening after a pause: start again while it is still my turn
    rec.onend = () => { if (!stopped) { try { rec.start() } catch { /* already running */ } } }
    rec.onerror = () => { /* "no-speech" etc.: onend restarts it */ }
    try { rec.start() } catch { /* not allowed */ }
    return () => { stopped = true; window.clearTimeout(pending); try { rec.stop() } catch { /* not running */ } }
  }, [myTurn, room?.turnIdx, socket]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Chitti's voice ---------- */
  const chittiAudio = useRef<HTMLAudioElement | null>(null)
  const aiSeen = useRef<Record<string, number>>({}) // when this page first saw each Chitti turn start speaking
  const inRoomRef = useRef(false)
  inRoomRef.current = !!room && room.status !== 'done' && room.status !== 'closed'
  // 3D Chitti avatars by userId, so the voice can drive their lip-sync
  const chittiAvatars = useRef<Record<string, ChittiAvatarHandle | null>>({})
  const stopChitti = () => {
    Object.values(chittiAvatars.current).forEach((h) => { try { h?.stop() } catch { /* cosmetic */ } })
    const a = chittiAudio.current
    if (a) { a.onended = null; a.pause(); a.removeAttribute('src'); a.load() }
    chittiAudio.current = null
  }
  useEffect(() => () => stopChitti(), []) // leaving the page
  const trBox = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!socket) return
    const onChitti = ({ turnIdx, userId, text, audio }: { turnIdx: number; userId: string; text: string; audio: string }) => {
      if (!inRoomRef.current) return // already left this GD
      setChittiLine({ userId, text, turnIdx, at: Date.now(), shown: 0 })
      stopChitti()
      const url = `data:audio/mpeg;base64,${audio}`
      const a = new Audio(url)
      chittiAudio.current = a
      // the 3D avatar lip-syncs to the same clip (decoded first, so the mouth starts with the voice)
      const avatar = chittiAvatars.current[userId]
      const clip = avatar ? Promise.race([avatar.prepare(url, text).catch(() => null), new Promise((r) => window.setTimeout(() => r(null), 1500))]) : Promise.resolve(null)
      a.onplaying = () => { clip.then((c) => { if (c && chittiAudio.current === a) avatar?.start(c) }) }
      const words = text.split(/\s+/).length
      const reveal = () => {
        const d = a.duration
        const k = d && isFinite(d) ? Math.min(1, a.currentTime / d) : 0
        setChittiLine((c) => (c && c.turnIdx === turnIdx ? { ...c, shown: Math.max(c.shown, Math.ceil(words * k)) } : c))
      }
      a.ontimeupdate = reveal
      const typing = window.setInterval(() => { if (chittiAudio.current !== a) return window.clearInterval(typing); if (!a.paused) reveal() }, 150)
      a.onended = () => {
        window.clearInterval(typing)
        setChittiLine((c) => (c && c.turnIdx === turnIdx ? { ...c, shown: words } : c))
        if (inRoomRef.current) socket.emit('gd:chitti-ended', { turnIdx })
      }
      clip.then(() => { if (chittiAudio.current === a) return a.play() }).catch(() => { flash('Tap anywhere on the page to hear Chitti.'); setChittiLine((c) => (c && c.turnIdx === turnIdx ? { ...c, shown: words } : c)) })
    }
    const onTranscript = (t: { turnIdx: number; userId: string; text: string }) =>
      setRoom((r) => (r ? { ...r, transcripts: [...r.transcripts.filter((x) => x.turnIdx !== t.turnIdx), t] } : r))
    const onLive = ({ turnIdx, userId, text }: { turnIdx: number; userId: string; text: string }) => setLive((l) => ({ ...l, [turnIdx]: { userId, text } }))
    socket.on('gd:chitti', onChitti)
    socket.on('gd:transcript', onTranscript)
    socket.on('gd:live', onLive)
    return () => { socket.off('gd:chitti', onChitti); socket.off('gd:transcript', onTranscript); socket.off('gd:live', onLive) }
  }, [socket])
  useEffect(() => { if (room?.status !== 'live' || !room.plan[room.turnIdx] || !room.currentUserId?.startsWith('chitti')) { stopChitti() } }, [room?.turnIdx, room?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // keep the newest words in view
  // newest speaker is shown first: jump back to the top when the next person starts
  useEffect(() => { trBox.current?.scrollTo({ top: 0, behavior: 'smooth' }) }, [room?.turnIdx])

  /* ---------- video links with the other students ---------- */
  const peerIds = useMemo(() => (room && !['done', 'closed'].includes(room.status) ? room.members.filter((m) => !m.isAi && !m.left && m.connected && m.userId !== me).map((m) => m.userId) : []), [room, me])
  const { streams, states: linkStates } = useGdCall({ socket, me, peers: peerIds, iceServers: hello?.iceServers || [], localStream: room ? cam : null })

  /* ---------- actions ---------- */
  const act = (ev: string, data: object = {}) => new Promise<{ ok: boolean; message?: string; room?: Room; locked?: boolean }>((res) => socket?.emit(ev, data, res))
  const host = async () => { setBusy(true); wantMedia.current = true; await startMedia(); const r = await act('gd:host', { seats }); setBusy(false); if (r.ok && r.room) { setShowJoin(false); setLive({}); applyRoom(r.room) } else { flash(r.message || 'Could not host'); if (r.locked) { setShowJoin(false); loadQuota() } } }
  const join = async (id: string) => { setBusy(true); wantMedia.current = true; await startMedia(); const r = await act('gd:join', { roomId: id }); setBusy(false); if (r.ok && r.room) { setShowJoin(false); setLive({}); applyRoom(r.room) } else { flash(r.message || 'Could not join'); if (r.locked) { setShowJoin(false); loadQuota() } } }
  const start = async () => { const r = await act('gd:start'); if (!r.ok) flash(r.message || 'Could not start') }
  const sendInvites = async () => {
    const r = await act('gd:invite', { userIds: inviteSel }) as { ok: boolean; sent?: number; message?: string }
    if (!r.ok || !r.sent) return flash(r.message || 'Could not send the invitations')
    flash(`Invitation sent to ${r.sent} student${r.sent > 1 ? 's' : ''}`); setInviteSel([]); setShowInvite(false)
  }
  const answerInvite = async (v: Invite, accept: boolean) => {
    setInvitesIn((l) => l.filter((x) => x.roomId !== v.roomId))
    if (!accept) { socket?.emit('gd:invite-reply', { roomId: v.roomId, accept: false }); return }
    await join(v.roomId)
  }
  const leave = async () => {
    if (room && ['prep', 'live'].includes(room.status) && !window.confirm('Leave this GD? You will not be scored.')) return
    stopChitti(); await act('gd:leave'); setRoom(null); setChittiLine(null); loadHistory()
  }
  const backToLobby = () => { stopChitti(); setRoom(null); setChittiLine(null); setViewSession(null); loadHistory() }

  void tick
  const serverNow = Date.now() + clockSkew

  /* ================= render ================= */
  const styles = <style>{CSS}</style>
  // invitations from hosts (shown on the GD page while not in a GD)
  const inviteCards = invitesIn.length > 0 && (!room || ['done', 'closed'].includes(room.status)) ? (
    <div className="gd-inv-stack">
      {invitesIn.slice(0, 3).map((v) => (
        <div key={v.roomId} className="gd-inv">
          <span className="gd-inv-ic"><FaEnvelope /></span>
          <div className="gd-inv-t">
            <b>{v.hostName}{v.college && v.college !== hello?.college ? ` (${v.college})` : ''} invited you to a GD</b>
            <small>“{v.topic.title}” · {v.filled}/{v.seats} joined</small>
            <div className="gd-inv-acts">
              <button className="gd-btn gd-btn-primary" disabled={busy || !canJoin} onClick={() => answerInvite(v, true)}>{busy ? <FaSpinner className="gd-spin" /> : <FaPlay />} Join now</button>
              <button className="gd-btn" onClick={() => answerInvite(v, false)}>Decline</button>
            </div>
            {!canJoin && <small className="gd-inv-warn">You have no GDs left this month.</small>}
          </div>
        </div>
      ))}
    </div>
  ) : null
  const head = <PageMetaData title="Group Discussion" />

  if (viewSession && token) return <div className="gd-page">{head}{styles}{inviteCards}<GdResults sessionId={viewSession} token={token} baseURL={baseURL} onBack={backToLobby} /></div>
  if (room?.status === 'done' && room.sessionId && token) return <div className="gd-page">{head}{styles}{inviteCards}<GdResults sessionId={room.sessionId} token={token} baseURL={baseURL} onBack={backToLobby} /></div>

  const pageHeader = (
    <div className="gd-header">
      <span className="gd-header-ic"><FaUsers /></span>
      <div><h1>Group Discussion (GD)</h1><p>Discuss • Participate • Communicate • Lead</p></div>
      {quota && (quota.access || quota.remaining > 0) && (() => {
        // GDs left this month as a ring: plan GDs + bought single GDs
        const total = Math.max(1, quota.access ? quota.limit + (quota.bonus || 0) : quota.remaining)
        const pct = Math.max(0, Math.min(1, quota.remaining / total))
        const C = 2 * Math.PI * 26
        return (
          <div className={`gd-quota${quota.remaining <= 0 ? ' is-out' : quota.remaining <= 5 ? ' is-low' : ''}`} title={`${quota.remaining} of ${total} GDs left this month`}>
            <svg viewBox="0 0 64 64" className="gd-quota-ring" aria-hidden>
              <circle cx="32" cy="32" r="26" className="gd-quota-track" />
              <circle cx="32" cy="32" r="26" className="gd-quota-fill" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
            </svg>
            <b className="gd-quota-n">{quota.remaining}</b>
            <div className="gd-quota-t">
              <strong>{quota.access ? 'GDs left' : `Single GD${quota.remaining === 1 ? '' : 's'} left`}</strong>
              {!(quota.access && quota.remaining > 0) && <small>{quota.remaining <= 0 ? 'More open on the 1st' : 'Use any time'}</small>}
            </div>
          </div>
        )
      })()}
    </div>
  )

  // ---------------- waiting for the plan check ----------------
  if ((!room || room.status === 'closed') && !quotaChecked && token) return <div className="gd-page">{head}{styles}<PageLoading text="Loading Group Discussion…" /></div>

  // ---------------- premium module: no plan and no single GD left ----------------
  if ((!room || room.status === 'closed') && quota && !quota.access && quota.remaining <= 0 && token) {
    return <div className="gd-page">{head}{styles}{notice && <div className="gd-toast">{notice}</div>}<GdPaywall baseURL={baseURL} token={token} user={user} prices={prices} limit={30} onUnlocked={() => { flash('Done! You can join a Group Discussion now.'); loadQuota() }} /></div>
  }

  // ---------------- dashboard (lobby) ----------------
  if (!room || room.status === 'closed') {
    const st = stats
    const skills: [string, string, IconType][] = [
      ['communication', 'Communication', FaCommentDots], ['content', 'Content Relevance', FaFileAlt], ['confidence', 'Confidence', FaBolt],
      ['teamwork', 'Team Participation', FaUserFriends], ['listening', 'Listening Skills', FaHeadphones], ['vocabulary', 'Vocabulary', FaBookOpen],
    ]
    const hasSkills = !!st && skills.some(([k]) => st.skills[k] != null)
    return (
      <div className="gd-page">
        {head}{styles}
        {pageHeader}
        {notice && <div className="gd-toast">{notice}</div>}
        {inviteCards}
        {room?.status === 'closed' && <div className="gd-alert"><FaExclamationTriangle /> That GD was closed. Join or host another one.</div>}
        {connErr && <div className="gd-alert"><FaExclamationTriangle /> {connErr}</div>}

        <div className="gd-dash">
        <div className="gd-stats">
          <StatCard tone="orange" icon={FaUsers} label="Total GD Sessions" value={st ? String(st.total) : '–'} />
          <StatCard tone="green" icon={FaRegCheckCircle} label="Completed Discussions" value={st ? String(st.completed) : '–'}
            foot={st && st.total ? <><FaArrowUp /> {st.completionPct}% <span>Completion</span></> : <span>Finish a GD to see this</span>} />
          <StatCard tone="amber" icon={FaTrophy} label="Average GD Score" value={st?.avgScore != null ? String(st.avgScore) : '–'} suffix="/ 100"
            foot={st?.scoreChange != null ? <Trend v={st.scoreChange} unit="" label="(Last 5 Sessions)" /> : <span>Compared after 6 GDs</span>} />
          <StatCard tone="purple" icon={FaChartBar} label="Communication Performance" value={st?.communicationPct != null ? `${st.communicationPct}%` : '–'}
            foot={st?.communicationChange != null ? <Trend v={st.communicationChange} unit="%" label="Improvement" /> : <span>From your GD scores</span>} />
        </div>

        <div className="gd-dash-row">
          <div className="gd-card gd-perf">
            <h3><span className="gd-h-ic"><FaChartBar /></span> Your GD Performance</h3>
            <div className="gd-perf-body">
              <Radar items={skills.map(([k, l]) => ({ label: l, value: st?.skills[k] ?? 0 }))} empty={!hasSkills} />
              <div className="gd-skills">
                <h4>Skill-wise Progress</h4>
                {skills.map(([k, l, Ic]) => {
                  const v = st?.skills[k]
                  return (
                    <div key={k} className="gd-skill">
                      <Ic className="gd-skill-ic" />
                      <span>{l}</span>
                      <div className="gd-skill-bar"><i style={{ width: `${v ?? 0}%` }} /></div>
                      <b>{v != null ? `${Math.round(v)}%` : '–'}</b>
                    </div>
                  )
                })}
                {!hasSkills && <p className="gd-muted gd-small">Complete your first GD to see your skills here.</p>}
              </div>
            </div>
          </div>

          <div className="gd-cta">
            <div className="gd-cta-text">
              <h2>Join a<br />Group Discussion</h2>
              <p>Participate in a live GD, share your views and get AI-based feedback with a performance score.</p>
              {quota && quota.remaining <= 0 ? (
                <button className="gd-cta-btn" onClick={() => buy('single')} disabled={buying}>
                  <span>{buying ? <FaSpinner className="gd-spin" /> : <FaPlus />}</span> {buying ? 'Opening payment…' : `Buy 1 more GD · ₹${SINGLE_GD_PRICE / 100}`}
                </button>
              ) : (
                <button className="gd-cta-btn" onClick={() => setShowJoin(true)} disabled={!hello || !canJoin}>
                  <span><FaPlay /></span> Join Discussion
                </button>
              )}
              {canJoin && lobby.length > 0 && <small className="gd-cta-live">● {lobby.length} open GD{lobby.length > 1 ? 's' : ''} waiting for members</small>}
            </div>
            <div className="gd-cta-art" aria-hidden>
              <div className="gd-cta-bubble"><FaCommentDots /></div>
              <div className="gd-cta-people">
                {['#fde68a', '#fecaca', '#bfdbfe', '#bbf7d0'].map((c, i) => <span key={i} style={{ background: c }}><FaUsers /></span>)}
              </div>
              <div className="gd-cta-table" />
            </div>
          </div>
        </div>

        <div className="gd-recent">
          {history.length === 0 ? (
            <div className="gd-card"><h3 className="gd-recent-h"><span className="gd-h-ic"><FaHistory /></span> GD Result – Individual Performance</h3><p className="gd-muted">Your result will appear here after your first discussion.</p></div>
          ) : (
            <>
              {token && (
                <GdResults compact sessionId={recentSel && history.some((h) => h._id === recentSel) ? recentSel : history[0]._id} token={token} baseURL={baseURL}
                  onBack={() => {}} onOpenFull={() => setViewSession(recentSel && history.some((h) => h._id === recentSel) ? recentSel : history[0]._id)} />
              )}
              {history.length > 1 && (
                <div className="gd-card">
                  <h3 className="gd-recent-h"><span className="gd-h-ic"><FaHistory /></span> Earlier discussions</h3>
                  <div className="gd-history">
                    {history.map((h) => {
                      const on = (recentSel && history.some((x) => x._id === recentSel) ? recentSel : history[0]._id) === h._id
                      return (
                        <button key={h._id} className={`gd-hist${on ? ' is-on' : ''}`} onClick={() => setRecentSel(h._id)}>
                          <span className="gd-hist-ic"><FaComments /></span>
                          <div><b>{h.topic.title}</b><small>{new Date(h.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · with {h.others.join(', ')}</small></div>
                          <span className="gd-score-pill">{h.overall ?? '–'}<small>/100</small></span>
                          <FaChevronRight className="gd-dim" />
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        </div>

        {showJoin && (
          <div className="jm-bg is-full" onClick={() => !busy && setShowJoin(false)}>
            <div className="jm" role="dialog" aria-modal="true" aria-label="Join a Group Discussion" onClick={(e) => e.stopPropagation()}>
              <div className="jm-head">
                <span className="jm-head-ic"><FaUsers /></span>
                <div>
                  <h3>Join a Group Discussion</h3>
                  <p>Join an open GD from your college, or host your own. Empty seats are filled by <b>Chitti</b>, our AI participant.</p>
                </div>
                <button className="jm-x" onClick={() => setShowJoin(false)} aria-label="Close"><FaTimes /></button>
              </div>

              {joinLoading && (
                <div className="jm-loading" role="status" aria-live="polite">
                  <div className="jm-loading-box">
                    <span className="jm-spinner" />
                    <b>Getting your GD room ready…</b>
                    <ul>
                      {loadSteps.map(([label, done]) => (
                        <li key={label} className={done ? 'is-done' : ''}>{done ? <FaCheck /> : <FaSpinner className="gd-spin" />} {label}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
              <div className="jm-body">
                <div className="jm-left">
                  <div className="jm-label">Device check</div>
                  <div className="jm-cam">
                    {local?.getVideoTracks().length && camOn ? <VideoTile stream={cam} muted mirror /> : <div className="gd-avatar">{initials(hello?.name || 'Me')}</div>}
                    <div className="jm-cam-chips">
                      <span className={local?.getVideoTracks().length && camOn ? 'ok' : 'bad'}>{local?.getVideoTracks().length && camOn ? <FaCheck /> : <FaTimes />} Camera</span>
                      <span className={local?.getAudioTracks().length ? 'ok' : 'bad'}>{local?.getAudioTracks().length ? <FaCheck /> : <FaTimes />} Microphone</span>
                    </div>
                    <div className="jm-cam-tools">
                      <button className={camOn ? '' : 'is-off'} onClick={() => setCamOn((v) => !v)} disabled={!local?.getVideoTracks().length} title={camOn ? 'Turn camera off' : 'Turn camera on'}>{camOn ? <FaVideo /> : <FaVideoSlash />}</button>
                    </div>
                  </div>
                  <div className="jm-mic">
                    <FaMicrophone />
                    <div className="jm-levels">{Array.from({ length: 18 }, (_, i) => <i key={i} className={i < Math.round(level * 18) ? 'on' : ''} />)}</div>
                  </div>
                  <small className="jm-hint">{local?.getAudioTracks().length ? 'Say something: the bars move when we can hear you.' : 'Microphone not available.'}</small>
                  {mediaErr && <div className="gd-alert gd-small"><FaExclamationTriangle /> {mediaErr}</div>}
                  {!!local?.getVideoTracks().length && (<>
                    <div className="jm-label jm-mt">Background</div>
                    {bgPicker}
                  </>)}

                </div>

                <div className="jm-right">
                  <div className="jm-duo">
                  {(() => {
                    const others = online.filter((o) => o.userId !== me)
                      .sort((a, b) => Number(b.ready && !b.inGD) - Number(a.ready && !a.inGD) || Number(a.inGD) - Number(b.inGD))
                    const readyN = others.filter((o) => o.ready && !o.inGD).length
                    return (
                      <div className="jm-panel jm-online">
                        <div className="jm-sec-h">
                          <div className="jm-label">Online now</div>
                          <span className={`jm-live${readyN ? ' is-on' : ''}`}><i /> {readyN} ready · {others.length} online</span>
                        </div>
                        <label className="jm-openall">
                          <input type="checkbox" checked={openAll} onChange={(e) => setOpenAll(e.target.checked)} />
                          <span className="jm-switch" />
                          <span><b>Open to other colleges</b><small>{openAll ? 'You can meet students from other colleges who switched this on too.' : 'Only students from your college can see you and your GDs.'}</small></span>
                        </label>
                        {others.length === 0 ? (
                          <small className="jm-online-none">No other student {openAll ? 'is' : 'from your college is'} on the GD page right now. Host a GD and Chitti will fill the empty seats.</small>
                        ) : (
                          <div className="jm-online-list">
                            {others.slice(0, 12).map((o) => {
                              const st = o.inGD ? 'is-gd' : o.ready ? 'is-ready' : 'is-idle'
                              return (
                                <span key={o.userId} className={`jm-person ${st}`} title={o.inGD ? 'In a GD' : o.ready ? 'Ready to join a GD' : 'On the GD page'}>
                                  <b>{initials(o.name)}<i /></b>{o.name.split(/\s+/)[0]}{o.otherCollege && o.college ? <small className="jm-coll">{o.college}</small> : null}<em>{o.inGD ? 'In a GD' : o.ready ? 'Ready' : 'Browsing'}</em>
                                </span>
                              )
                            })}
                            {others.length > 12 && <span className="jm-person is-more">+{others.length - 12}</span>}
                          </div>
                        )}
                      </div>
                    )
                  })()}
                  <div className="jm-panel">
                  <div className="jm-sec-h">
                    <div className="jm-label">Open discussions</div>
                    <span className={`jm-live${lobby.length ? ' is-on' : ''}`}><i /> {lobby.length} open</span>
                  </div>
                  {lobby.length === 0 ? (
                    <div className="jm-empty">
                      <span><FaComments /></span>
                      <div><b>No open GDs right now</b><small>Host one below. If nobody joins, Chitti takes the empty seats.</small></div>
                    </div>
                  ) : (
                    <div className="jm-open-list">
                      {lobby.map((g) => (
                        <div key={g.id} className="jm-open">
                          <span className="jm-open-av">{initials(g.hostName)}</span>
                          <div className="jm-open-t">
                            <b>{g.topic.title}</b>
                            <small>Hosted by {g.hostName}{g.college && g.college !== hello?.college ? ` (${g.college})` : ''} · {g.topic.category}</small>
                            <div className="jm-seats-dots">{Array.from({ length: g.seats }, (_, i) => <i key={i} className={i < g.filled ? 'on' : ''} />)}<em>{g.filled}/{g.seats} joined</em></div>
                          </div>
                          <button className="gd-btn gd-btn-primary" disabled={busy || g.filled >= g.seats} onClick={() => join(g.id)}>{g.filled >= g.seats ? 'Full' : 'Join'}</button>
                        </div>
                      ))}
                    </div>
                  )}

                  </div>
                  </div>

                  <div className="jm-divider"><span>or</span></div>

                  <div className="jm-label">Host a new GD</div>
                  <div className="jm-size">
                    {(hello?.seatOptions || [3, 5]).map((n) => (
                      <button key={n} className={seats === n ? 'is-on' : ''} onClick={() => setSeats(n)} aria-pressed={seats === n}>
                        <span className="jm-radio" />
                        <div className="jm-size-people">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
                        <b>{n} Members</b>
                        <small>About {Math.round((n * 2 * (hello?.turnSeconds ?? 120)) / 60)} min · {hello?.rounds ?? 2} rounds</small>
                      </button>
                    ))}
                  </div>
                  <button className="jm-host" disabled={!hello || busy} onClick={host}>
                    {busy ? <FaSpinner className="gd-spin" /> : <FaPlay />} {(() => {
                      const g = lobby.find((x) => x.filled < x.seats)
                      return g ? `Join ${g.hostName.split(/\s+/)[0]}'s GD (${g.filled}/${g.seats} joined)` : `Host a GD with ${seats} members`
                    })()}
                  </button>
                  <small className="jm-note">A random topic is picked. You can start any time; Chitti joins for missing members.</small>
                </div>
              </div>

              <div className="jm-foot"><FaRegCheckCircle /> Your camera and mic are used only during the GD. Your speech is turned into text for scoring; recordings are not stored.</div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ---------------- live GD room ----------------
  const isHost = room.hostUserId === me
  const present = room.members.filter((m) => !m.left)
  const cur = room.plan[room.turnIdx]
  const curMember = room.members.find((m) => m.userId === room.currentUserId)
  const aiTurn = room.status === 'live' && !!curMember?.isAi
  // Chitti gets the same 2:00 slot as students, counted from when it starts speaking
  const aiKey = `${room.id}:${room.turnIdx}`
  if (aiTurn && !room.aiThinking && !aiSeen.current[aiKey]) aiSeen.current[aiKey] = Date.now()
  const aiStart = aiTurn && !room.aiThinking ? (chittiLine?.turnIdx === room.turnIdx ? chittiLine.at : aiSeen.current[aiKey]) : null
  const remaining = aiTurn
    ? (aiStart ? Math.max(0, room.turnSeconds * 1000 - (Date.now() - aiStart)) : room.turnSeconds * 1000)
    : room.status === 'live' && room.turnEndsAt ? room.turnEndsAt - serverNow : room.status === 'prep' && room.phaseEndsAt ? room.phaseEndsAt - serverNow : 0
  const pct = room.status === 'live' && (aiTurn || room.turnEndsAt) ? Math.max(0, Math.min(100, (remaining / (room.turnSeconds * 1000)) * 100)) : 0
  const elapsed = room.status === 'live' && (aiStart || (!aiTurn && room.turnEndsAt)) ? room.turnSeconds * 1000 - remaining : 0
  const seatNo = (id: string) => room.members.findIndex((m) => m.userId === id) + 1
  const nameOf = (id: string) => room.members.find((m) => m.userId === id)?.name || 'Someone'
  const emptySeats = Math.max(0, room.seats - present.length)
  // final AI text where ready; otherwise the live caption (current turn, or a turn still being finalised)
  const finals = new Map(room.transcripts.map((t) => [t.turnIdx, t]))
  const lines: { turnIdx: number; userId: string; text: string; state: 'final' | 'live' | 'saving' }[] = []
  room.plan.forEach((p, i) => {
    const f = finals.get(i)
    const typingAi = i === room.turnIdx && room.status === 'live' && p.userId.startsWith('chitti')
    if (f && !typingAi) lines.push({ turnIdx: i, userId: f.userId, text: f.text, state: 'final' })
    else if (i === room.turnIdx && room.status === 'live') {
      const isAi = p.userId.startsWith('chitti')
      lines.push({ turnIdx: i, userId: p.userId, text: isAi ? (room.aiThinking ? '' : chittiLine?.turnIdx === i ? chittiLine.text.split(/\s+/).slice(0, chittiLine.shown).join(' ') : f ? f.text.split(/\s+/).slice(0, Math.ceil((elapsed / 1000) * 2.6)).join(' ') : '') : live[i]?.text || '', state: 'live' })
    } else if (live[i]?.text && i < room.turnIdx) lines.push({ turnIdx: i, userId: p.userId, text: live[i].text, state: 'saving' })
  })
  // connection quality from the video links
  const linkVals = Object.values(linkStates)
  const conn = linkVals.some((s) => s === 'failed' || s === 'disconnected') ? ['Poor', 'is-bad'] : linkVals.some((s) => s !== 'connected') ? ['Connecting…', 'is-mid'] : ['Good', 'is-good']
  const roundLabel = cur?.round === room.rounds ? 'Summary & Conclusion' : 'Opening & Discussion'

  const memberTile = (m: Member) => {
    const isMe = m.userId === me
    const speaking = room.status === 'live' && room.currentUserId === m.userId
    const stream = isMe ? cam : streams[m.userId] || null
    const showVideo = !m.isAi && (isMe ? camOn && !!local?.getVideoTracks().length : m.cam && !!stream?.getVideoTracks().length)
    const link = isMe || m.isAi ? 'connected' : linkStates[m.userId]
    const bars = link === 'connected' ? 3 : link === 'connecting' || link === 'new' || !link ? 2 : 1
    const n = seatNo(m.userId)
    // per-person countdown in the tile corner
    const nextId = room.status === 'prep' ? room.plan[0]?.userId : room.status === 'live' ? room.plan[room.turnIdx + 1]?.userId : undefined
    const clock = speaking && !room.aiThinking
      ? <div className={`gd-tile-clock${remaining < 20000 ? ' is-low' : ''}`}><FaStopwatch /> {mmss(remaining)}</div>
      : room.status === 'prep' && nextId === m.userId
        ? <div className="gd-tile-clock is-next"><FaStopwatch /> Starts in {mmss(remaining)}</div>
        : nextId === m.userId && !speaking
          ? <div className="gd-tile-clock is-next">Up next</div>
          : null
    return (
      <div key={m.userId} className={`gd-tile${speaking ? ' is-speaking' : ''}${m.left ? ' is-left' : ''}${m.isAi ? ' is-ai' : ''}`}>
        {m.isAi ? (
          <ChittiAvatar
            ref={(h) => { chittiAvatars.current[m.userId] = h }}
            userId={m.userId}
            state={speaking ? (room.aiThinking ? 'thinking' : 'speaking') : room.status === 'live' ? 'listening' : 'idle'}
          />
        ) : showVideo ? <VideoTile stream={stream} muted={isMe} mirror={isMe} /> : (
          <div className="gd-avatar" style={m.isAi ? undefined : { background: COLORS[(n - 1) % COLORS.length] }}>{m.isAi ? <FaRobot /> : initials(m.name)}</div>
        )}
        {/* other students' sound plays even when their camera is off */}
        {!isMe && !m.isAi && !showVideo && stream && <audio autoPlay ref={(el) => { if (el && el.srcObject !== stream) el.srcObject = stream }} />}
        {clock}
        {speaking && <div className="gd-speaking-tag">{room.aiThinking && m.isAi ? <><FaSpinner className="gd-spin" /> Thinking…</> : <><span className="gd-eq"><i /><i /><i /></span> Speaking…</>}</div>}
        <div className="gd-tile-bar">
          <span className={`gd-tile-mic${m.isAi || (m.mic && speaking) ? ' is-on' : ''}`}>{m.isAi || (m.mic && speaking) ? <FaMicrophone /> : <FaMicrophoneSlash />}</span>
          <b>P{n} – {m.name}{isMe ? ' (You)' : ''}{m.isAi ? ' · AI' : ''}</b>
          {m.isHost && <FaCrown className="gd-crown" title="Host" />}
          {!m.isAi && !m.connected && !m.left && <span className="gd-badge-warn">reconnecting</span>}
          {m.left && <span className="gd-badge-warn">left</span>}
          <span className="gd-signal">{[1, 2, 3].map((b) => <i key={b} className={b <= bars ? 'on' : ''} style={{ height: 4 + b * 3 }} />)}</span>
        </div>
      </div>
    )
  }

  const tiles = [...present.map((m) => memberTile(m)), ...(room.status === 'waiting' ? Array.from({ length: emptySeats }, (_, i) => (
    <div key={`e${i}`} className="gd-tile is-empty"><div className="gd-avatar"><FaUserPlus /></div><div className="gd-tile-bar"><b>{(() => { const p = (room.invites || []).filter((v) => v.status === 'pending'); return i < p.length ? `Invited ${p[i].name.split(/\s+/)[0]} · waiting for reply` : 'Waiting… Chitti takes this seat if empty' })()}</b>{isHost && room.status === 'waiting' && <button className="gd-tile-inv" onClick={() => { setInviteSel([]); setInviteQ(''); setShowInvite(true) }}><FaUserPlus /> Invite</button>}</div></div>
  )) : [])]
  // 3 → 2 + 1, 4 → 2 + 2, 5 → 3 + 2
  const topCount = tiles.length === 3 || tiles.length === 4 ? 2 : Math.min(3, tiles.length)
  const topRow = tiles.slice(0, topCount)
  const bottomRow = tiles.slice(topCount)

  return (
    <div className="gd-page gd-in">
      {head}{styles}
      {notice && <div className="gd-toast">{notice}</div>}
      {showInvite && isHost && room.status === 'waiting' && (() => {
        const invited = new Map((room.invites || []).map((v) => [v.userId, v.status]))
        const memberIds = new Set(present.map((m) => m.userId))
        const pending = (room.invites || []).filter((v) => v.status === 'pending').length
        const free = Math.max(0, room.seats - present.length - pending)
        const q = inviteQ.trim().toLowerCase()
        const people = online
          .filter((o) => o.userId !== me && !memberIds.has(o.userId) && (!q || o.name.toLowerCase().includes(q)))
          .sort((a, b) => Number(a.inGD) - Number(b.inGD) || Number(b.ready) - Number(a.ready) || a.name.localeCompare(b.name))
        const toggle = (id: string) => setInviteSel((l) => l.includes(id) ? l.filter((x) => x !== id) : l.length >= free ? l : [...l, id])
        return (
          <div className="gd-inv-bg" onClick={() => setShowInvite(false)}>
            <div className="gd-inv-modal" onClick={(e) => e.stopPropagation()}>
              <div className="gd-inv-h">
                <div><b>Invite students</b><small>Pick students to invite. Choose below whether others can still join.</small></div>
                <button className="gd-inv-x" onClick={() => setShowInvite(false)} aria-label="Close"><FaTimes /></button>
              </div>
              <div className="gd-inv-who" role="radiogroup" aria-label="Who can join">
                <button className={!room.private ? 'is-on' : ''} onClick={() => act('gd:privacy', { private: false })}><FaUsers /> Anyone can join<small>Invited students + any free student{room.global ? ' (other colleges too)' : ''}</small></button>
                <button className={room.private ? 'is-on' : ''} onClick={() => act('gd:privacy', { private: true })}><FaLock /> Only invited<small>Hidden from others; only your picks join</small></button>
              </div>
              <div className="gd-inv-search"><FaSearch /><input autoFocus placeholder={`Search ${online.filter((o) => o.userId !== me).length} online students`} value={inviteQ} onChange={(e) => setInviteQ(e.target.value)} /></div>
              <div className="gd-inv-free">{free > 0 ? `${inviteSel.length} of ${free} free seat${free > 1 ? 's' : ''} selected` : 'All seats are taken or invited'}</div>
              <div className="gd-inv-list">
                {people.length === 0 && <p className="gd-muted gd-small">{q ? 'No online student matches that name.' : `No other student${openAll ? '' : ' from your college'} is online right now.`}</p>}
                {people.map((o) => {
                  const st = invited.get(o.userId)
                  const on = inviteSel.includes(o.userId)
                  const blocked = o.inGD || st === 'pending' || (!on && inviteSel.length >= free)
                  return (
                    <button key={o.userId} className={`gd-inv-row${on ? ' is-on' : ''}`} disabled={blocked && !on} onClick={() => toggle(o.userId)}>
                      <span className={`gd-inv-check${on ? ' is-on' : ''}`}>{on && <FaCheck />}</span>
                      <span className="gd-inv-av">{initials(o.name)}</span>
                      <span className="gd-inv-name">{o.name}{o.otherCollege && o.college ? <small>{o.college}</small> : null}</span>
                      <em className={o.inGD ? 'is-gd' : st === 'pending' ? 'is-pend' : st === 'declined' ? 'is-dec' : o.ready ? 'is-ready' : ''}>
                        {o.inGD ? 'In a GD' : st === 'pending' ? 'Invited' : st === 'declined' ? 'Declined' : o.ready ? 'Ready' : 'Online'}
                      </em>
                    </button>
                  )
                })}
              </div>
              <div className="gd-inv-f">
                <span className="gd-muted gd-small">{room.private ? <><FaLock /> Only invited students can join</> : <><FaUsers /> Anyone free can join</>}</span>
                <button className="gd-btn gd-btn-primary" disabled={!inviteSel.length} onClick={sendInvites}><FaEnvelope /> Send {inviteSel.length || ''} invitation{inviteSel.length === 1 ? '' : 's'}</button>
              </div>
            </div>
          </div>
        )
      })()}

      <div className="gd-room">
        <div className="gd-main gd-card">
          <div className="gd-topbar">
            <span className="gd-header-ic gd-ic-sm"><FaUsers /></span>
            <span className="gd-topic-label">Discussion Topic</span>
            <span className="gd-topic-sep" />
            <h2 className="gd-topic-title">“{room.topic.title}”</h2>
            {room.status === 'waiting' && isHost && emptySeats > 0 ? (
              <button className="gd-round-pill gd-invite-pill" onClick={() => { setInviteSel([]); setInviteQ(''); setShowInvite(true) }}>
                <FaUserPlus />
                <span><b>Invite students</b><small>{present.length}/{room.seats} joined{room.private ? ' · invite only' : ''}</small></span>
              </button>
            ) : (
            <div className="gd-round-pill">
              {room.status === 'waiting' && <><b>Waiting room</b><small>{present.length}/{room.seats} joined</small></>}
              {room.status === 'prep' && <><b>Get ready</b><small>Think of your points</small></>}
              {room.status === 'live' && cur && <><b>Round {cur.round} of {room.rounds}</b><small>{roundLabel}</small></>}
              {room.status === 'evaluating' && <><b>Finished</b><small>Scoring…</small></>}
            </div>
            )}
            <div className={`gd-timer${room.status === 'live' && !room.aiThinking && pct < 20 ? ' is-low' : ''}`}>
              <FaStopwatch />
              <div>
                {room.status === 'live' && !room.aiThinking && <><b>{mmss(remaining)}</b><small>/ {mmss(room.turnSeconds * 1000)} ({room.currentUserId === me ? 'Your Turn' : `${curMember?.name}'s turn`})</small></>}
                {room.status === 'live' && room.aiThinking && <><b>…</b><small>{curMember?.name} is preparing</small></>}
                {room.status === 'prep' && <><b>{mmss(remaining)}</b><small>Starts soon</small></>}
                {room.status === 'waiting' && <><b>--:--</b><small>Not started</small></>}
                {room.status === 'evaluating' && <><b><FaSpinner className="gd-spin" /></b><small>AI is scoring</small></>}
              </div>
            </div>
          </div>
          {room.status === 'live' && !room.aiThinking && <div className="gd-timebar"><i style={{ width: `${pct}%` }} /></div>}

          {mediaErr && <div className="gd-alert gd-small"><FaExclamationTriangle /> {mediaErr}</div>}
          {room.status === 'evaluating' && <div className="gd-banner"><FaSpinner className="gd-spin" /> The discussion is over. AI is preparing everyone's result: this takes under a minute.</div>}

          <div className={`gd-grid${room.status === 'prep' ? ' is-prep' : ''} cols${Math.max(topRow.length, 1)}${bottomRow.length ? ' is-2rows' : ''}`}>
            {room.status === 'prep' && (() => {
              const total = (hello?.prepSeconds || 20) * 1000
              const k = Math.max(0, Math.min(1, remaining / total))
              const C = 2 * Math.PI * 54
              const first = room.plan[0] ? room.members.find((x) => x.userId === room.plan[0].userId) : null
              return (
                <div className="gd-prep" role="status" aria-live="polite">
                  <div className="gd-prep-ring">
                    <svg viewBox="0 0 120 120" aria-hidden="true">
                      <circle cx="60" cy="60" r="54" className="bg" />
                      <circle cx="60" cy="60" r="54" className="fg" strokeDasharray={C} strokeDashoffset={C * (1 - k)} />
                    </svg>
                    <span className="gd-prep-spin" aria-hidden="true" />
                    <div className="gd-prep-num"><b>{Math.max(0, Math.ceil(remaining / 1000))}</b><small>seconds</small></div>
                  </div>
                  <h3>Round 1 starts in {mmss(remaining)}</h3>
                  <p>Read the topic and plan your points.</p>
                  {first && <span className="gd-prep-first">First speaker: <b>P1 – {first.name}{first.userId === me ? ' (You)' : ''}</b></span>}
                </div>
              )
            })()}
            <div className={`gd-row n${topRow.length}`}>{topRow}</div>
            {bottomRow.length > 0 && <div className={`gd-row gd-row-2 n${bottomRow.length}`}>{bottomRow}</div>}
          </div>

          {myTurn && (
            <div className="gd-myturn">
              <div><b><FaMicrophone /> Your turn: speak now</b><small>Everyone can hear you. Press Done when you finish.</small></div>
              <div className="gd-meter gd-meter-sm"><i style={{ width: `${Math.round(level * 100)}%` }} /></div>
            </div>
          )}
          {uploading && <div className="gd-muted gd-small gd-center-sm"><FaSpinner className="gd-spin" /> Saving your turn…</div>}

          <div className="gd-controls">
            <div className="gd-ctl-info">
              <span><FaUsers /> Participants: <b>{present.length}</b></span>
              <span className="gd-sep" />
              <span className={`gd-conn ${conn[1]}`}><span className="gd-signal">{[1, 2, 3].map((b) => <i key={b} className="on" style={{ height: 4 + b * 3 }} />)}</span> Connection: <b>{conn[0]}</b></span>
            </div>
            <div className="gd-ctl-mid">
              <button className={`gd-round-btn${micOn ? '' : ' is-off'}`} onClick={() => setMicOn((v) => !v)} title={micAllowed ? (micOn ? 'Mute' : 'Unmute') : 'Your mic opens on your turn'}>{micOn ? <FaMicrophone /> : <FaMicrophoneSlash />}</button>
              <button className={`gd-round-btn${camOn ? '' : ' is-off'}`} onClick={() => setCamOn((v) => !v)} disabled={!local?.getVideoTracks().length} title={camOn ? 'Turn camera off' : 'Turn camera on'}>{camOn ? <FaVideo /> : <FaVideoSlash />}</button>
              <span className="gd-bg-wrap">
                <button className={`gd-round-btn${camBg !== 'none' ? '' : ' is-off'}`} onClick={() => setShowBgMenu((v) => !v)} disabled={!local?.getVideoTracks().length || !camOn} title="Change background">{camBg !== 'none' ? <MdBlurOn /> : <MdBlurOff />}</button>
                {showBgMenu && <div className="gd-bg-pop" onMouseLeave={() => setShowBgMenu(false)}><div className="gd-bg-pop-h"><b>Background</b><button onClick={() => setShowBgMenu(false)} aria-label="Close"><FaTimes /></button></div>{bgPicker}</div>}
              </span>
              {myTurn && <button className="gd-btn gd-btn-primary" onClick={() => socket?.emit('gd:done')}><FaCheck /> Done speaking</button>}
              {room.status === 'waiting' && isHost && (
                <button className="gd-btn gd-btn-primary" onClick={start}><FaPlay /> Start GD {emptySeats > 0 && <small className="gd-chip-ai" title={`${emptySeats} Chitti${emptySeats > 1 ? 's' : ''} will take the empty seat${emptySeats > 1 ? 's' : ''}`}><FaRobot /> +{emptySeats}</small>}</button>
              )}
              {room.status === 'waiting' && !isHost && <span className="gd-muted gd-small">Waiting for {nameOf(room.hostUserId)} (host) to start…</span>}
            </div>
            <button className="gd-leave" onClick={leave}><FaPhoneSlash /> Leave GD</button>
          </div>
        </div>

        <aside className="gd-card gd-side">
          <div className="gd-side-head">
            <h3><span className="gd-h-ic"><FaCommentDots /></span> Live Transcription</h3>
            <span className="gd-rt"><i /> Real-time</span>
          </div>
          <div className="gd-tabs">
            <button className={trTab === 'live' ? 'is-on' : ''} onClick={() => setTrTab('live')}>Live Transcript</button>
            <button className={trTab === 'timeline' ? 'is-on' : ''} onClick={() => setTrTab('timeline')}>Speaker Timeline</button>
          </div>
          {trTab === 'live' ? (
            <div className="gd-transcript" ref={trBox}>
              {lines.length === 0 && <p className="gd-muted gd-small">What each person says appears here while they speak.</p>}
              {[...lines].reverse().map((t) => {
                const n = seatNo(t.userId)
                const isAi = t.userId.startsWith('chitti')
                return (
                  <div key={t.turnIdx} className={`gd-msg${t.state === 'live' ? ' is-live' : ''}`}>
                    <span className="gd-msg-av" style={{ background: isAi ? '#7c3aed' : COLORS[(n - 1) % COLORS.length] }}>P{n}</span>
                    <div className="gd-msg-body">
                      <div className="gd-msg-top">
                        <b>{nameOf(t.userId)}{t.userId === me ? ' (You)' : ''}</b>
                        {t.state === 'live' && <em>(Speaking…)</em>}
                        {t.state === 'saving' && <small className="gd-saving-tag">finalising…</small>}
                        <span>{t.state === 'live' && room.turnEndsAt ? mmss(elapsed) : `R${room.plan[t.turnIdx]?.round}`}</span>
                      </div>
                      <p className={t.state === 'live' && t.text ? `is-typing${isAi ? ' is-ai' : ''}` : undefined}>{t.text ? <>{t.text}{t.state === 'live' && <span className="gd-caret" aria-hidden="true" />}</> : <em className="gd-muted">{t.state === 'live' ? (isAi && room.aiThinking ? 'Thinking…' : 'Listening…') : '(no speech)'}</em>}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="gd-transcript">
              {room.plan.length === 0 ? <p className="gd-muted gd-small">The order appears when the GD starts. Each person speaks once per round.</p> : (
                <ol className="gd-order">
                  {room.plan.map((p, i) => (
                    <li key={i} className={i === room.turnIdx ? 'is-now' : i < room.turnIdx ? 'is-done' : ''}>
                      <span className="gd-msg-av gd-av-sm" style={{ background: p.userId.startsWith('chitti') ? '#7c3aed' : COLORS[(seatNo(p.userId) - 1) % COLORS.length] }}>P{seatNo(p.userId)}</span>
                      <div><b>{nameOf(p.userId)}{p.userId === me ? ' (You)' : ''}</b><small>Round {p.round} · {p.round === room.rounds ? 'Summary' : 'Opening'} · {mmss(room.turnSeconds * 1000)}</small></div>
                      {i < room.turnIdx && <FaCheck className="gd-ok" />}{i === room.turnIdx && room.status === 'live' && <em>now</em>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

const COLORS = ['#ff7a00', '#db2777', '#0891b2', '#16a34a', '#7c3aed', '#ca8a04']

function StatCard({ tone, icon: Icon, label, value, suffix, foot }: { tone: string; icon: IconType; label: string; value: string; suffix?: string; foot?: ReactNode }) {
  return (
    <div className={`gd-stat is-${tone}`}>
      <span className="gd-stat-ic"><Icon /></span>
      <div>
        <small>{label}</small>
        <b>{value}{suffix && <em> {suffix}</em>}</b>
        {foot && <div className="gd-stat-foot">{foot}</div>}
      </div>
    </div>
  )
}

function Trend({ v, unit, label }: { v: number; unit: string; label: string }) {
  const up = v >= 0
  return <><span className={up ? 'gd-up' : 'gd-down'}>{up ? <FaArrowUp /> : <FaArrowDown />} {up ? '+' : ''}{v}{unit}</span> <span>{label}</span></>
}

/** hexagon skill chart (values 0-100) */
function Radar({ items, empty }: { items: { label: string; value: number }[]; empty: boolean }) {
  const W = 380, H = 270, cx = W / 2, cy = H / 2 + 4, R = 84
  const pt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / items.length
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  }
  const ring = (f: number) => items.map((_, i) => pt(i, R * f).join(',')).join(' ')
  const shape = items.map((it, i) => pt(i, (R * Math.max(0, Math.min(100, it.value))) / 100).join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="gd-radar" role="img" aria-label="Skill chart">
      {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={ring(f)} fill="none" stroke="#fed7aa" strokeWidth="1" />)}
      {items.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#fed7aa" /> })}
      {!empty && <polygon points={shape} fill="rgba(255,122,0,.35)" stroke="#ff7a00" strokeWidth="2" />}
      {!empty && items.map((it, i) => { const [x, y] = pt(i, (R * it.value) / 100); return <circle key={i} cx={x} cy={y} r="3.5" fill="#ff7a00" /> })}
      {items.map((it, i) => {
        const [x, y] = pt(i, R + 20)
        const anchor = Math.abs(x - cx) < 5 ? 'middle' : x > cx ? 'start' : 'end'
        return (
          <text key={i} x={x} y={y} textAnchor={anchor} className="gd-radar-l">
            <tspan x={x} dy="-2">{it.label}</tspan>
            <tspan x={x} dy="13" className="gd-radar-v">{empty ? '–' : `(${Math.round(it.value)}%)`}</tspan>
          </text>
        )
      })}
    </svg>
  )
}

const CSS = `
.gd-page{padding:20px;display:flex;flex-direction:column;gap:16px;color:var(--dash-text,#0f172a)}
.gd-page h1,.gd-page h2,.gd-page h3,.gd-page h4{color:var(--dash-text,#0f172a);margin:0}
.gd-card{background:var(--dash-card-bg,#fff);border:1px solid var(--dash-border,#e2e8f0);border-radius:16px;padding:18px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.gd-card h3{font-size:16px;font-weight:800;margin:0 0 12px;display:flex;align-items:center;gap:10px}
.gd-h-ic{width:30px;height:30px;border-radius:8px;background:#fff1e6;color:#ff7a00;display:inline-flex;align-items:center;justify-content:center;font-size:14px}
.gd-muted{color:var(--dash-gray,#64748b);font-size:13px}
.gd-small{font-size:12px}
.gd-dim{opacity:.45}
.gd-spin{animation:gdspin 1s linear infinite}@keyframes gdspin{to{transform:rotate(360deg)}}
.gd-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--dash-border,#e2e8f0);background:var(--dash-card-bg,#fff);color:inherit;border-radius:10px;padding:9px 14px;font-weight:700;font-size:13px;cursor:pointer}
.gd-btn small{font-weight:500;opacity:.85}
.gd-btn:disabled{opacity:.55;cursor:not-allowed}
.gd-btn-primary{background:#ff7a00;border-color:#ff7a00;color:#fff}
.gd-w100{width:100%}
.gd-alert{display:flex;gap:8px;align-items:center;background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:10px;padding:10px 14px;font-size:13px}
.gd-toast{position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:3000;background:#0f172a;color:#fff;padding:10px 18px;border-radius:10px;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.2)}
.gd-header{display:flex;align-items:center;gap:14px}
.gd-header-ic{width:52px;height:52px;border-radius:50%;background:#ff7a00;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:24px;flex:0 0 auto}
.gd-ic-sm{width:40px;height:40px;border-radius:10px;font-size:18px}
.gd-header h1{font-size:24px;font-weight:800}
.gd-header p{margin:2px 0 0;color:#475569;font-size:14px}
/* dashboard: sizes follow the content area (it narrows when the side menu opens) */
.gd-dash{container-type:inline-size;display:flex;flex-direction:column;gap:16px}
/* stats */
.gd-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
@container (max-width:980px){.gd-stats{grid-template-columns:repeat(2,1fr)}}
@container (max-width:520px){.gd-stats{grid-template-columns:1fr}}
.gd-stat{position:relative;overflow:hidden;display:flex;gap:12px;align-items:center;border-radius:14px;padding:14px 16px;border:1px solid;min-width:0}
.gd-stat::after{content:'';position:absolute;right:-30px;bottom:-44px;width:130px;height:80px;border-radius:50%;opacity:.35}
.gd-stat small{display:block;font-size:12.5px;font-weight:700;color:#1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gd-stat b{display:block;font-size:25px;font-weight:800;line-height:1.2;color:#0f172a}
.gd-stat b em{font-style:normal;font-size:13px;font-weight:600;color:#475569}
.gd-stat-foot{font-size:11.5px;color:#475569;display:flex;gap:4px;align-items:center;white-space:nowrap}
.gd-stat-foot svg{font-size:10px}
.gd-stat-ic{width:44px;height:44px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:19px;flex:0 0 auto;position:relative;z-index:1}
.gd-stat>div{position:relative;z-index:1;min-width:0}
.gd-stat.is-orange{background:#fff7f0;border-color:#fde3cc}.gd-stat.is-orange .gd-stat-ic{background:#ffe4cc;color:#ff7a00}.gd-stat.is-orange::after{background:#fdba74}
.gd-stat.is-green{background:#f0fdf4;border-color:#cdeed8}.gd-stat.is-green .gd-stat-ic{background:#dcfce7;color:#16a34a}.gd-stat.is-green::after{background:#86efac}
.gd-stat.is-amber{background:#fffbeb;border-color:#fdecc0}.gd-stat.is-amber .gd-stat-ic{background:#fef3c7;color:#d97706}.gd-stat.is-amber::after{background:#fcd34d}
.gd-stat.is-purple{background:#f5f3ff;border-color:#e4defe}.gd-stat.is-purple .gd-stat-ic{background:#ede9fe;color:#7c3aed}.gd-stat.is-purple::after{background:#c4b5fd}
.gd-stat.is-green .gd-stat-foot svg,.gd-up{color:#16a34a;font-weight:700}
.gd-down{color:#dc2626;font-weight:700}
/* performance + CTA */
.gd-dash-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;align-items:stretch}
@container (max-width:1050px){.gd-dash-row{grid-template-columns:1fr}}
.gd-perf{padding:16px 18px}
.gd-perf-body{display:grid;grid-template-columns:minmax(200px,.9fr) minmax(0,1.1fr);gap:16px;align-items:center}
@container (max-width:640px){.gd-perf-body{grid-template-columns:1fr}}
.gd-radar{width:100%;max-width:340px;margin:auto;display:block;overflow:visible}
.gd-radar-l{font-size:13px;font-weight:700;fill:#1e293b}
.gd-radar-v{font-weight:500;fill:#475569}
.gd-skills{border-left:1px solid var(--dash-border,#e2e8f0);padding-left:16px;min-width:0}
@container (max-width:640px){.gd-skills{border-left:0;padding-left:0}}
.gd-skills h4{font-size:14px;font-weight:800;margin-bottom:4px}
.gd-skill{display:grid;grid-template-columns:18px max-content minmax(40px,1fr) 38px;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:13px}
.gd-skill>span{white-space:nowrap}
.gd-skill-ic{color:#ff7a00}
.gd-skill-bar{height:7px;border-radius:5px;background:#f1f5f9;overflow:hidden}
.gd-skill-bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#ff9a3c,#ff7a00)}
.gd-skill b{text-align:right}
.gd-cta{position:relative;overflow:hidden;border-radius:16px;background:linear-gradient(135deg,#ff8a1f,#ff6a00);color:#fff;padding:22px 24px;display:flex;gap:10px;min-height:240px}
.gd-cta-text{position:relative;z-index:2;max-width:58%;align-self:center}
.gd-page .gd-cta h2{color:#fff;font-size:26px;font-weight:800;line-height:1.15}
.gd-cta p{margin:10px 0 16px;font-size:13.5px;line-height:1.5;opacity:.95}
.gd-cta-btn{display:inline-flex;align-items:center;gap:10px;background:#fff;color:#ea580c;border:0;border-radius:999px;padding:10px 22px 10px 10px;font-weight:800;font-size:14.5px;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.15)}
.gd-cta-btn span{width:28px;height:28px;border-radius:50%;background:#ff6a00;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:11px}
.gd-cta-btn:disabled{opacity:.7}
.gd-cta-live{display:block;margin-top:10px;font-size:12px;font-weight:700}
.gd-quota{position:relative;margin-left:auto;display:flex;align-items:center;gap:12px;padding:8px 18px 8px 8px;border-radius:999px;background:#fff;border:1px solid #fed7aa;box-shadow:0 6px 18px rgba(255,122,0,.12)}
.gd-quota-ring{width:60px;height:60px;transform:rotate(-90deg);flex:0 0 auto}
.gd-quota-track{fill:none;stroke:#ffedd5;stroke-width:6}
.gd-quota-fill{fill:none;stroke:#ff7a00;stroke-width:6;stroke-linecap:round;transition:stroke-dashoffset .6s ease}
.gd-quota.is-low .gd-quota-fill{stroke:#f59e0b}
.gd-quota.is-out .gd-quota-fill{stroke:#ef4444}
.gd-quota-n{position:absolute;left:8px;top:8px;width:60px;height:60px;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800;color:#0f172a}
.gd-quota-t{display:flex;flex-direction:column;line-height:1.25}
.gd-quota-t strong{font-size:15px;font-weight:800;color:#0f172a}
.gd-quota-t small{font-size:12.5px;color:#64748b;font-weight:600}

.gd-cta-art{position:absolute;right:0;bottom:0;width:42%;height:100%}
.gd-cta-bubble{position:absolute;top:22px;right:56px;width:52px;height:42px;border-radius:13px;border:3px solid #fff;display:flex;align-items:center;justify-content:center;font-size:20px}
.gd-cta-people{position:absolute;bottom:46px;right:18px;display:grid;grid-template-columns:repeat(2,50px);gap:12px 22px}
.gd-cta-people span{width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#9a3412;font-size:20px;border:3px solid rgba(255,255,255,.8);box-shadow:0 4px 12px rgba(0,0,0,.12)}
.gd-cta-table{position:absolute;bottom:18px;right:8px;width:170px;height:30px;border-radius:50%;background:rgba(255,255,255,.28)}
@container (max-width:1050px){.gd-cta{min-height:200px}.gd-cta-text{max-width:62%}}
@container (max-width:520px){.gd-cta-art{display:none}.gd-cta-text{max-width:100%}}
/* history */
.gd-history{display:flex;flex-direction:column;gap:8px}
.gd-hist{display:flex;align-items:center;gap:12px;border:1px solid var(--dash-border,#e2e8f0);border-radius:12px;padding:10px 12px;background:var(--dash-card-bg,#fff);text-align:left;color:inherit;cursor:pointer}
.gd-hist:hover{border-color:#fdba74}
.gd-hist.is-on{border-color:#ff7a00;background:#fff7ed}
.gd-recent{display:flex;flex-direction:column;gap:12px}
.gd-recent-h{font-size:16px;font-weight:800;display:flex;align-items:center;gap:10px;margin:4px 0 0}
.gd-hist-ic{width:36px;height:36px;border-radius:10px;background:#fff1e6;color:#ff7a00;display:inline-flex;align-items:center;justify-content:center}
.gd-hist>div{flex:1;min-width:0;display:flex;flex-direction:column}
.gd-hist small{color:#64748b;font-size:12px}
.gd-score-pill{font-weight:800;font-size:18px;color:#ff7a00}
.gd-score-pill small{font-size:11px;color:#64748b}
/* join modal */
.gd-modal-bg{position:fixed;inset:0;z-index:2500;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}
.gd-modal{background:var(--dash-card-bg,#fff);border-radius:18px;width:min(880px,100%);max-height:92vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.gd-modal-head{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;margin-bottom:14px}
.gd-modal-head h3{font-size:19px;font-weight:800;margin:0 0 4px}
.gd-x{border:0;background:#f1f5f9;border-radius:50%;width:32px;height:32px;cursor:pointer;color:#475569}
.gd-modal-body{display:grid;grid-template-columns:260px 1fr;gap:20px}
@media(max-width:720px){.gd-modal-body{grid-template-columns:1fr}}
.gd-modal-left{display:flex;flex-direction:column;gap:8px}
.gd-modal-right h4{font-size:14px;font-weight:800;margin-bottom:8px;display:flex;gap:8px;align-items:center}
.gd-rules{display:flex;flex-direction:column;gap:6px;margin-top:6px}
.gd-rules span{display:inline-flex;gap:6px;align-items:center;background:#fff7ed;border:1px solid #fed7aa;border-radius:20px;padding:5px 11px;font-size:12px;font-weight:600;color:#9a3412}
.gd-meter{height:6px;border-radius:4px;background:#e2e8f0;overflow:hidden}
.gd-meter i{display:block;height:100%;background:#16a34a;transition:width .1s}
.gd-meter-sm{width:120px}
.gd-seats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 12px}
.gd-seats button{border:1.5px solid var(--dash-border,#e2e8f0);background:var(--dash-card-bg,#fff);border-radius:12px;padding:10px;display:flex;flex-direction:column;align-items:center;cursor:pointer;color:inherit}
.gd-seats button b{font-size:24px}
.gd-seats button small{font-size:11.5px;color:#64748b}
.gd-seats button.is-on{border-color:#ff7a00;background:#fff7ed}
.gd-open-list{display:flex;flex-direction:column;gap:8px}
.gd-open{display:flex;align-items:center;gap:12px;border:1px solid var(--dash-border,#e2e8f0);border-radius:12px;padding:10px 12px}
.gd-open>div{flex:1;min-width:0;display:flex;flex-direction:column}
.gd-open small{color:#64748b;font-size:12px}
.gd-filled{font-weight:800;color:#ff7a00}
/* join modal (professional) */
.jm-bg{position:fixed;inset:0;z-index:2500;background:rgba(15,23,42,.6);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;animation:jmfade .15s ease-out}
@keyframes jmfade{from{opacity:0}}
.jm{position:relative;background:#fff;border-radius:20px;width:min(940px,100%);max-height:94vh;overflow:auto;box-shadow:0 30px 80px rgba(15,23,42,.35);animation:jmup .2s ease-out}
@keyframes jmup{from{transform:translateY(12px);opacity:.6}}
.jm-head{display:flex;gap:14px;align-items:center;padding:20px 24px;background:linear-gradient(135deg,#fff4ea,#fff 70%);border-bottom:1px solid #f1e4d8}
.jm-head-ic{width:46px;height:46px;border-radius:12px;background:linear-gradient(135deg,#ff8a1f,#ff6a00);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:20px;flex:0 0 auto;box-shadow:0 6px 14px rgba(255,106,0,.3)}
.jm-head>div{flex:1}
.gd-page .jm-head h3{font-size:19px;font-weight:800;margin:0;color:#0f172a}
.jm-head p{margin:3px 0 0;font-size:13px;color:#475569}
.jm-x{border:1px solid #e2e8f0;background:#fff;border-radius:10px;width:36px;height:36px;cursor:pointer;color:#475569;display:inline-flex;align-items:center;justify-content:center}
.jm-x:hover{background:#f8fafc}
.jm-body{display:grid;grid-template-columns:300px 1fr;gap:0}
/* full-screen join window */
.jm-bg.is-full{padding:0;backdrop-filter:none}
.jm-bg.is-full .jm{width:100%;height:100%;max-height:none;border-radius:0;display:flex;flex-direction:column;overflow:hidden}
.jm-bg.is-full .jm-head{padding:18px 32px}
.jm-bg.is-full .jm-body{flex:1;min-height:0;grid-template-columns:minmax(340px,440px) 1fr}
.jm-bg.is-full .jm-left{padding:26px 30px;overflow:auto}
.jm-bg.is-full .jm-right{padding:26px 40px;overflow:auto;justify-content:safe center;gap:14px}
.jm-bg.is-full .jm-left{justify-content:center}
.jm-bg.is-full .jm-right>*{width:100%;max-width:980px;margin-left:auto;margin-right:auto}
.jm-bg.is-full .jm-foot{border-radius:0}
@media(max-width:760px){.jm-bg.is-full .jm-body{grid-template-columns:1fr;overflow:auto}.jm-bg.is-full .jm-left,.jm-bg.is-full .jm-right{overflow:visible}}
@media(max-width:760px){.jm-body{grid-template-columns:1fr}}
.jm-left{padding:20px 22px;background:#fafbfc;border-right:1px solid #eef0f3;display:flex;flex-direction:column;gap:8px}
.jm-right{padding:20px 24px;display:flex;flex-direction:column;gap:10px}
.jm-label{font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#64748b}
.jm-mt{margin-top:12px}
.jm-cam{position:relative;aspect-ratio:4/3;border-radius:14px;overflow:hidden;background:#1e293b}
.jm-cam video{width:100%;height:100%;object-fit:cover;display:block}
.jm-cam video.is-mirror{transform:scaleX(-1)}
.jm-cam-chips{position:absolute;left:8px;bottom:8px;display:flex;gap:6px}
.jm-cam-chips span{display:inline-flex;gap:5px;align-items:center;font-size:11px;font-weight:700;border-radius:999px;padding:3px 9px;background:rgba(15,23,42,.65);color:#fff;backdrop-filter:blur(4px)}
.jm-cam-chips span.ok svg{color:#4ade80}.jm-cam-chips span.bad svg{color:#f87171}
.jm-cam-tools{position:absolute;right:8px;bottom:8px}
.jm-cam-tools button{width:32px;height:32px;border-radius:50%;border:0;background:rgba(15,23,42,.65);color:#fff;cursor:pointer}
.jm-cam-tools button.is-off{background:#dc2626}
.jm-mic{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px 12px;color:#475569}
.jm-levels{flex:1;display:flex;gap:3px;align-items:center;height:16px}
.jm-levels i{flex:1;height:100%;border-radius:2px;background:#e2e8f0}
.jm-levels i.on{background:#16a34a}
.jm-hint{color:#64748b;font-size:12px}
.jm-head{position:relative;z-index:6}
.jm-loading{position:absolute;inset:0;z-index:5;background:rgba(255,255,255,.92);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;animation:jmfade .15s ease-out}
.jm-loading-box{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}
.jm-loading-box b{font-size:16px;color:#0f172a}
.jm-spinner{width:52px;height:52px;border-radius:50%;border:4px solid #ffe4cc;border-top-color:#ff7a00;animation:jmspin .8s linear infinite}
@keyframes jmspin{to{transform:rotate(360deg)}}
.jm-loading-box ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px;min-width:240px;text-align:left}
.jm-loading-box li{display:flex;align-items:center;gap:10px;font-size:13.5px;color:#64748b;background:#f8fafc;border:1px solid #eef0f3;border-radius:10px;padding:8px 12px}
.jm-loading-box li svg{color:#ff7a00}
.jm-loading-box li.is-done{color:#0f172a}
.jm-loading-box li.is-done svg{color:#16a34a}
.bgp{display:flex;flex-direction:column;gap:6px}
.bgp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.bgp-item{position:relative;padding:0;border:2px solid transparent;border-radius:10px;overflow:hidden;cursor:pointer;background:#e2e8f0;aspect-ratio:16/10}
.bgp-item img{width:100%;height:100%;object-fit:cover;display:block}
.bgp-item small{position:absolute;left:0;right:0;bottom:0;padding:2px 4px;font-size:10.5px;font-weight:700;color:#fff;background:linear-gradient(transparent,rgba(15,23,42,.75));text-align:left}
.bgp-plain{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:22px;color:#475569;background:#f1f5f9}
.bgp-plain.is-blur{background:linear-gradient(135deg,#cbd5e1,#e2e8f0 50%,#cbd5e1);color:#334155}
.bgp-item.is-on{border-color:#ff7a00;box-shadow:0 0 0 2px rgba(255,122,0,.25)}
.bgp-item:disabled{opacity:.45;cursor:not-allowed}
.bgp-note{font-size:11.5px;color:#64748b}
.gd-bg-wrap{position:relative;display:inline-flex}
.gd-bg-pop{position:absolute;bottom:56px;left:50%;transform:translateX(-50%);width:330px;background:#fff;border-radius:14px;padding:12px;box-shadow:0 20px 50px rgba(2,6,23,.45);z-index:5}
.gd-bg-pop-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;color:#0f172a;font-size:13.5px}
.gd-bg-pop-h button{border:0;background:#f1f5f9;border-radius:8px;width:26px;height:26px;cursor:pointer;color:#475569}
.jm-steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.jm-steps li{display:flex;gap:10px;align-items:flex-start}
.jm-steps li>span{width:22px;height:22px;border-radius:50%;background:#fff1e6;color:#ea580c;font-size:11.5px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;border:1px solid #fed7aa}
.jm-steps b{display:block;font-size:13px;color:#0f172a}
.jm-steps small{display:block;font-size:12px;color:#64748b}
.jm-sec-h{display:flex;justify-content:space-between;align-items:center}
.gd-inv-stack{position:fixed;right:20px;bottom:20px;z-index:2100;display:flex;flex-direction:column;gap:10px;width:min(380px,calc(100vw - 40px))}
.gd-inv{display:flex;gap:12px;padding:14px 16px;border-radius:16px;background:#fff;border:1px solid #fed7aa;box-shadow:0 18px 40px rgba(15,23,42,.18);animation:gdInvIn .35s ease-out}
@keyframes gdInvIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.gd-inv-ic{width:40px;height:40px;border-radius:12px;background:#fff7ed;color:#ea580c;display:inline-flex;align-items:center;justify-content:center;font-size:17px;flex:0 0 auto}
.gd-inv-t{min-width:0;flex:1}.gd-inv-t b{display:block;font-size:14px;color:#0f172a}.gd-inv-t>small{display:block;font-size:12.5px;color:#64748b;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gd-inv-acts{display:flex;gap:8px;margin-top:10px}.gd-inv-warn{display:block;color:#b91c1c;font-size:12px;margin-top:6px}
.gd-invite-pill{display:inline-flex !important;flex-direction:row !important;align-items:center;gap:10px;cursor:pointer;font:inherit;text-align:left;transition:background .15s,box-shadow .15s}
.gd-invite-pill>svg{font-size:18px;color:#ea580c;flex:0 0 auto}
.gd-invite-pill span{display:flex;flex-direction:column}
.gd-invite-pill:hover{background:#fff7ed !important;box-shadow:0 4px 14px rgba(234,88,12,.18)}
.gd-tile-inv{margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;border:0;background:#ff7a00;color:#fff;font-size:12px;font-weight:800;cursor:pointer}
.gd-inv-bg{position:fixed;inset:0;z-index:2050;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:20px}
.gd-inv-modal{width:min(520px,100%);max-height:min(640px,90vh);display:flex;flex-direction:column;background:#fff;border-radius:18px;box-shadow:0 30px 70px rgba(0,0,0,.3);overflow:hidden}
.gd-inv-h{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:18px 20px 12px}.gd-inv-h b{display:block;font-size:17px;color:#0f172a}.gd-inv-h small{display:block;font-size:12.5px;color:#64748b;margin-top:3px}
.gd-inv-x{border:0;background:#f1f5f9;color:#475569;width:32px;height:32px;border-radius:10px;cursor:pointer;flex:0 0 auto}
.gd-inv-search{display:flex;align-items:center;gap:8px;margin:0 20px;padding:9px 12px;border:1px solid #e2e8f0;border-radius:12px;color:#94a3b8}.gd-inv-search input{border:0;outline:0;flex:1;font-size:14px;color:#0f172a;background:transparent}
.gd-inv-free{padding:10px 20px 6px;font-size:12px;font-weight:700;color:#ea580c}
.gd-inv-list{flex:1;overflow:auto;padding:4px 12px 8px;display:flex;flex-direction:column;gap:2px}
.gd-inv-row{display:flex;align-items:center;gap:12px;padding:9px 10px;border:0;border-radius:12px;background:transparent;text-align:left;cursor:pointer}
.gd-inv-row:hover:not(:disabled){background:#f8fafc}.gd-inv-row.is-on{background:#fff7ed}.gd-inv-row:disabled{opacity:.5;cursor:not-allowed}
.gd-inv-check{width:20px;height:20px;border-radius:6px;border:1.5px solid #cbd5e1;display:inline-flex;align-items:center;justify-content:center;font-size:11px;color:#fff;flex:0 0 auto}.gd-inv-check.is-on{background:#ff7a00;border-color:#ff7a00}
.gd-inv-av{width:34px;height:34px;border-radius:50%;background:#e2e8f0;color:#475569;font-size:12px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}
.gd-inv-name{flex:1;font-size:14px;font-weight:700;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gd-inv-row em{font-style:normal;font-size:11.5px;font-weight:800;color:#64748b;background:#f1f5f9;border-radius:999px;padding:3px 10px}
.gd-inv-row em.is-ready{color:#15803d;background:#dcfce7}.gd-inv-row em.is-gd{color:#c2410c;background:#ffedd5}.gd-inv-row em.is-pend{color:#1d4ed8;background:#dbeafe}.gd-inv-row em.is-dec{color:#b91c1c;background:#fee2e2}
.gd-inv-f{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 20px;border-top:1px solid #eef2f6}.gd-inv-f .gd-btn-primary{margin-left:auto}
.jm-duo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:stretch}
@media (max-width:1100px){.jm-duo{grid-template-columns:1fr}}
.jm-panel{display:flex;flex-direction:column;gap:12px;min-width:0;padding:16px 18px;border:1px solid #e8edf3;border-radius:16px;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.jm-panel .jm-sec-h{min-height:26px}
.jm-panel .jm-empty{flex:1;border-style:dashed;padding:14px 16px}
.jm-panel .jm-open-list{max-height:200px}
.jm-online-list{max-height:132px;overflow:auto}
.jm-online-none{font-size:12.5px;color:#64748b}
.jm-openall{display:flex;align-items:center;gap:10px;cursor:pointer;padding:8px 12px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;margin:0}
.jm-openall input{position:absolute;opacity:0;pointer-events:none}
.jm-switch{position:relative;width:36px;height:20px;border-radius:999px;background:#cbd5e1;flex:0 0 auto;transition:background .2s}
.jm-switch::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:transform .2s}
.jm-openall input:checked+.jm-switch{background:#ff7a00}.jm-openall input:checked+.jm-switch::after{transform:translateX(16px)}
.jm-openall b{display:block;font-size:13px;color:#0f172a}.jm-openall small{display:block;font-size:11.5px;color:#64748b}
.jm-coll{font-size:10.5px;font-weight:700;color:#7c3aed;background:#f5f3ff;border-radius:999px;padding:1px 7px}
.gd-inv-who{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 20px 12px}
.gd-inv-who button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:10px 12px;border:1.5px solid #e2e8f0;border-radius:12px;background:#fff;font-size:13px;font-weight:800;color:#0f172a;cursor:pointer;text-align:left}
.gd-inv-who button svg{color:#94a3b8;margin-bottom:2px}.gd-inv-who button small{font-size:11px;font-weight:600;color:#64748b}
.gd-inv-who button.is-on{border-color:#ff7a00;background:#fff7ed}.gd-inv-who button.is-on svg{color:#ea580c}
.gd-inv-name small{display:block;font-size:11px;font-weight:700;color:#7c3aed}
.jm-online-list{display:flex;flex-wrap:wrap;gap:8px}
.jm-person{display:inline-flex;align-items:center;gap:8px;padding:5px 12px 5px 5px;border:1px solid #e2e8f0;border-radius:999px;background:#fff;font-size:13px;font-weight:700;color:#0f172a}
.jm-person b{position:relative;width:28px;height:28px;border-radius:50%;background:#e2e8f0;color:#475569;font-size:11px;display:inline-flex;align-items:center;justify-content:center}
.jm-person b i{position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;border:2px solid #fff;background:#94a3b8}
.jm-person em{font-style:normal;font-size:11px;font-weight:700;color:#94a3b8}
.jm-person.is-ready{border-color:#bbf7d0;background:#f0fdf4}.jm-person.is-ready b{background:#16a34a;color:#fff}.jm-person.is-ready b i{background:#22c55e;animation:gdblink 1.4s infinite}.jm-person.is-ready em{color:#15803d}
.jm-person.is-gd b{background:#ffedd5;color:#c2410c}.jm-person.is-gd b i{background:#f97316}.jm-person.is-gd em{color:#c2410c}
.jm-person.is-more{padding:5px 12px;color:#64748b}
.jm-live{display:inline-flex;gap:6px;align-items:center;font-size:12px;font-weight:700;color:#64748b;background:#f1f5f9;border-radius:999px;padding:3px 10px}
.jm-live i{width:7px;height:7px;border-radius:50%;background:#94a3b8}
.jm-live.is-on{background:#dcfce7;color:#15803d}.jm-live.is-on i{background:#16a34a;animation:gdblink 1.4s infinite}
.jm-empty{display:flex;gap:14px;align-items:center;border:1.5px dashed #d8dee6;border-radius:14px;padding:16px 18px;background:#fbfcfd}
.jm-empty>span{width:44px;height:44px;border-radius:12px;background:#f1f5f9;color:#94a3b8;display:inline-flex;align-items:center;justify-content:center;font-size:20px;flex:0 0 auto}
.jm-empty b{display:block;font-size:14px;color:#0f172a}
.jm-empty small{display:block;font-size:12.5px;color:#64748b;margin-top:2px}
.jm-open-list{display:flex;flex-direction:column;gap:8px;max-height:230px;overflow:auto}
.jm-open{display:flex;gap:12px;align-items:center;border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;transition:border-color .15s,box-shadow .15s}
.jm-open:hover{border-color:#fdba74;box-shadow:0 4px 14px rgba(255,122,0,.08)}
.jm-open-av{width:38px;height:38px;border-radius:50%;background:#ff7a00;color:#fff;font-weight:800;font-size:13px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}
.jm-open-t{flex:1;min-width:0}
.jm-open-t b{display:block;font-size:13.5px;color:#0f172a}
.jm-open-t small{display:block;font-size:12px;color:#64748b}
.jm-seats-dots{display:flex;gap:4px;align-items:center;margin-top:5px}
.jm-seats-dots i{width:10px;height:10px;border-radius:50%;background:#e2e8f0}
.jm-seats-dots i.on{background:#ff7a00}
.jm-seats-dots em{font-style:normal;font-size:11.5px;color:#64748b;margin-left:4px;font-weight:600}
.jm-divider{display:flex;align-items:center;gap:10px;color:#94a3b8;font-size:12px;font-weight:700;margin:6px 0}
.jm-divider::before,.jm-divider::after{content:'';flex:1;height:1px;background:#eef0f3}
.jm-size{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.jm-size button{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;border:1.5px solid #e2e8f0;background:#fff;border-radius:14px;padding:14px 16px;cursor:pointer;color:inherit;transition:border-color .15s,box-shadow .15s}
.jm-size button:hover{border-color:#fdba74}
.jm-size button.is-on{border-color:#ff7a00;background:#fffaf5;box-shadow:0 0 0 3px rgba(255,122,0,.12)}
.jm-size b{font-size:15px;color:#0f172a}
.jm-size small{font-size:12px;color:#64748b}
.jm-radio{position:absolute;top:14px;right:14px;width:18px;height:18px;border-radius:50%;border:2px solid #cbd5e1}
.jm-size button.is-on .jm-radio{border:5px solid #ff7a00}
.jm-size-people{display:flex;margin-bottom:4px}
.jm-size-people i{width:22px;height:22px;border-radius:50%;border:2px solid #fff;background:#fed7aa;margin-left:-6px}
.jm-size-people i:first-child{margin-left:0;background:#ff7a00}
.jm-host{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;margin-top:4px;border:0;border-radius:12px;padding:13px;background:linear-gradient(135deg,#ff8a1f,#ff6a00);color:#fff;font-weight:800;font-size:14.5px;cursor:pointer;box-shadow:0 8px 18px rgba(255,106,0,.28)}
.jm-host:disabled{opacity:.6;cursor:not-allowed}
.jm-note{color:#64748b;font-size:12px;text-align:center}
.jm-foot{display:flex;gap:8px;align-items:center;padding:12px 24px;border-top:1px solid #eef0f3;background:#fafbfc;color:#64748b;font-size:12px;border-radius:0 0 20px 20px}
.jm-foot svg{color:#16a34a;flex:0 0 auto}
/* live room */
.gd-room{display:grid;grid-template-columns:1fr 340px;gap:16px;align-items:stretch}
/* live GD: full screen over the portal */
.gd-page.gd-in{position:fixed;inset:0;z-index:2400;margin:0;max-width:none;padding:14px;background:#eef2f7;overflow:auto;display:flex;flex-direction:column}
.gd-in .gd-room{flex:1;min-height:0;grid-template-columns:minmax(0,1fr) clamp(380px,28vw,480px)}
.gd-in .gd-main{min-height:0}
.gd-in .gd-side{min-height:0;overflow:hidden}
.gd-in .gd-side .gd-transcript{min-height:0}
@media(min-width:1101px){.gd-page.gd-in{overflow:hidden}}
.gd-in .gd-transcript{max-height:none}
.gd-in .gd-row.n1{grid-template-columns:minmax(0,720px)}
/* tiles grow to fill the free height (16:10 tiles, sized from the space left) */
.gd-in .gd-grid{flex:1;min-height:300px;container-type:size;justify-content:center;--h:100cqh;--cols:3}
.gd-in .gd-grid.cols2{--cols:2}.gd-in .gd-grid.cols1{--cols:1}
.gd-in .gd-grid.is-2rows{--h:calc((100cqh - 10px) / 2)}
.gd-in .gd-grid .gd-row{width:calc(var(--n) * min((100% - (var(--cols) - 1) * 10px) / var(--cols), var(--h) * 1.6) + (var(--n) - 1) * 10px);margin:0 auto}
.gd-in .gd-row{--n:3}
.gd-in .gd-row.n1{--n:1;grid-template-columns:1fr}
.gd-in .gd-row.n2{--n:2}
.gd-in .gd-tile{aspect-ratio:auto;height:min(var(--h), calc((100cqw - (var(--cols) - 1) * 10px) / var(--cols) * .75))}
/* meeting-style full screen: white header, dark video stage, control bar, transcript docked right */
.gd-page.gd-in{padding:0;gap:0;background:#0b1220}
.gd-in .gd-room{gap:0;height:100%}
.gd-in .gd-main{border:0;border-radius:0;padding:0;gap:0;box-shadow:none;background:radial-gradient(1200px 600px at 50% 40%,#1c2740 0,#0f172a 55%,#0b1220 100%)}
.gd-in .gd-topbar{background:#fff;padding:12px 24px;border-bottom:1px solid #e2e8f0;box-shadow:0 2px 10px rgba(2,6,23,.18);position:relative;z-index:1}
.gd-in .gd-timebar{margin:0;border-radius:0;height:4px;background:rgba(255,255,255,.08)}
.gd-in .gd-banner,.gd-in .gd-myturn,.gd-in .gd-alert{margin:12px 24px 0}
.gd-in .gd-myturn{margin-bottom:14px}
.gd-in .gd-grid{padding:18px 24px}
.gd-grid{position:relative}
.gd-grid.is-prep .gd-row{filter:blur(10px) saturate(.8);opacity:.55;pointer-events:none;transition:filter .3s,opacity .3s}
.gd-prep{position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;color:#fff;animation:jmfade .2s ease-out}
.gd-prep-ring{position:relative;width:170px;height:170px}
.gd-prep-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.gd-prep-ring circle{fill:none;stroke-width:8}
.gd-prep-ring circle.bg{stroke:rgba(255,255,255,.12)}
.gd-prep-ring circle.fg{stroke:#ff7a00;stroke-linecap:round;transition:stroke-dashoffset .5s linear;filter:drop-shadow(0 0 8px rgba(255,122,0,.6))}
.gd-prep-spin{position:absolute;inset:-12px;border-radius:50%;border:2px dashed rgba(255,176,102,.45);animation:jmspin 6s linear infinite}
.gd-prep-num{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.gd-prep-num b{font-size:52px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums}
.gd-prep-num small{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#cbd5e1;margin-top:4px}
.gd-page .gd-prep h3{margin:8px 0 0;font-size:22px;font-weight:800;color:#fff}
.gd-prep p{margin:0;color:#cbd5e1;font-size:14px}
.gd-prep-first{margin-top:4px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:6px 14px;font-size:13px;color:#e2e8f0}
.gd-prep-first b{color:#ffb066}
.gd-in .gd-tile{border-color:#273449;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.gd-in .gd-tile.is-empty{background:rgba(255,255,255,.03);border:2px dashed rgba(148,163,184,.35);box-shadow:none}
.gd-in .gd-tile.is-empty .gd-avatar{background:rgba(148,163,184,.15);color:#94a3b8}
.gd-in .gd-tile.is-empty .gd-tile-bar{color:#94a3b8}
.gd-in .gd-controls{margin:0;padding:12px 24px;border-top:1px solid rgba(255,255,255,.08);background:rgba(2,6,23,.55);backdrop-filter:blur(6px)}
.gd-in .gd-ctl-info{color:#cbd5e1}
.gd-in .gd-ctl-info b{color:#fff}
.gd-in .gd-sep{background:rgba(255,255,255,.15)}
.gd-in .gd-round-btn.is-off{background:#334155;color:#e2e8f0}
.gd-in .gd-side{border:0;border-left:1px solid #e2e8f0;border-radius:0;box-shadow:none;padding:16px 18px}
@media(max-width:1100px){.gd-in .gd-room{grid-template-columns:1fr;height:auto}.gd-in .gd-side{border-left:0;border-top:1px solid #e2e8f0}}
@media(max-width:1100px){.gd-room{grid-template-columns:1fr}}
.gd-main{display:flex;flex-direction:column;gap:12px;background:linear-gradient(180deg,#fff7f0 0,#fff 140px)}
.gd-topbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.gd-topic-label{font-weight:800;color:#c2410c;font-size:15px}
.gd-topic-sep{width:1px;height:28px;background:#fdba74}
.gd-page .gd-topic-title{flex:1;min-width:220px;margin:0;font-size:clamp(19px,1.5vw,23px);font-weight:800;line-height:1.3;letter-spacing:-.005em;color:#15803d}
.gd-round-pill{display:flex;flex-direction:column;align-items:center;background:#fff;border:1px solid #fed7aa;border-radius:12px;padding:6px 14px}
.gd-round-pill b{color:#c2410c;font-size:13.5px}
.gd-round-pill small{color:#475569;font-size:11.5px}
.gd-timer{display:flex;align-items:center;gap:10px;background:#ff7a00;color:#fff;border-radius:12px;padding:8px 16px;min-width:180px}
.gd-timer>svg{font-size:24px}
.gd-timer b{display:block;font-size:24px;font-weight:800;line-height:1.1}
.gd-timer small{font-size:11.5px;opacity:.95}
.gd-timer.is-low{background:#dc2626}
.gd-timebar{height:5px;border-radius:4px;background:#ffe4cc;overflow:hidden;margin-top:-4px}
.gd-timebar i{display:block;height:100%;background:#ff7a00;transition:width .5s linear}
.gd-banner{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:10px;padding:9px 14px;font-size:13px;display:flex;gap:8px;align-items:center}
.gd-grid{display:flex;flex-direction:column;gap:10px}
.gd-row{display:grid;gap:10px;grid-template-columns:repeat(3,1fr)}
.gd-row.n1{grid-template-columns:minmax(0,560px);justify-content:center}
.gd-row.n2{grid-template-columns:repeat(2,1fr)}
.gd-row-2{width:67%;margin:0 auto}
.gd-row-2.n1{width:34%}
@media(max-width:700px){.gd-row,.gd-row-2{grid-template-columns:repeat(2,1fr)!important;width:100%!important}}
.gd-tile{position:relative;aspect-ratio:16/10;border-radius:14px;overflow:hidden;background:#1e293b;border:3px solid transparent;transition:border-color .2s,box-shadow .2s}
.gd-tile video{width:100%;height:100%;object-fit:cover;display:block}
.gd-tile video.is-mirror{transform:scaleX(-1)}
.gd-tile.is-speaking{border-color:#ff7a00;box-shadow:0 0 0 4px rgba(255,122,0,.22)}
.gd-tile.is-left{opacity:.45}
.gd-tile.is-empty{background:#f8fafc;border:2px dashed #cbd5e1}
.gd-tile.is-empty .gd-avatar{background:#e2e8f0;color:#94a3b8}
.gd-tile.is-empty .gd-tile-bar{background:none;color:#64748b}
.gd-tile.is-ai{background:linear-gradient(135deg,#4c1d95,#7c3aed)}
.gd-avatar{position:absolute;inset:0;margin:auto;width:76px;height:76px;border-radius:50%;background:#334155;color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800}
.gd-tile.is-ai .gd-avatar{background:rgba(255,255,255,.16)}
.gd-chitti3d{position:absolute;inset:0;background-size:cover;background-position:center}
.gd-chitti3d::before{content:'';position:absolute;inset:0;background:rgba(255,255,255,.72);transition:opacity .5s;pointer-events:none}
.gd-chitti3d.is-ready::before{opacity:0}
.gd-tile.is-ai.is-speaking .gd-avatar{animation:gdpulse 1.2s ease-in-out infinite}
@keyframes gdpulse{50%{transform:scale(1.12);box-shadow:0 0 0 12px rgba(255,255,255,.12)}}
.gd-tile-bar{position:absolute;left:8px;right:8px;bottom:8px;display:flex;gap:7px;align-items:center;background:rgba(15,23,42,.62);backdrop-filter:blur(4px);color:#fff;border-radius:8px;padding:5px 9px;font-size:12.5px}
.gd-tile-bar b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gd-tile-mic{width:20px;height:20px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:10px;background:#dc2626}
.gd-tile-mic.is-on{background:#16a34a}
.gd-crown{color:#fbbf24}
.gd-signal{display:inline-flex;align-items:flex-end;gap:2px}
.gd-signal i{width:3px;border-radius:1px;background:rgba(255,255,255,.35)}
.gd-signal i.on{background:#facc15}
.gd-tile-clock{position:absolute;top:8px;right:8px;z-index:2;display:inline-flex;align-items:center;gap:6px;background:rgba(15,23,42,.78);color:#fff;font-size:14px;font-weight:800;font-variant-numeric:tabular-nums;border-radius:8px;padding:5px 10px;backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.12)}
.gd-tile-clock svg{color:#ffb066;font-size:12px}
.gd-tile-clock.is-low{background:#dc2626;border-color:#fca5a5;animation:gdclock 1s ease-in-out infinite}
.gd-tile-clock.is-low svg{color:#fff}
.gd-tile-clock.is-next{font-size:11.5px;font-weight:700;background:rgba(15,23,42,.6);color:#e2e8f0}
@keyframes gdclock{50%{opacity:.75}}
.gd-speaking-tag{position:absolute;top:8px;left:8px;background:#ff7a00;color:#fff;font-size:11.5px;font-weight:800;border-radius:8px;padding:4px 10px;display:flex;gap:6px;align-items:center}
.gd-eq{display:inline-flex;gap:2px;align-items:flex-end;height:11px}
.gd-eq i{width:2px;background:#fff;border-radius:1px;animation:gdeq .9s ease-in-out infinite}
.gd-eq i:nth-child(2){animation-delay:.2s}.gd-eq i:nth-child(3){animation-delay:.4s}
@keyframes gdeq{0%,100%{height:3px}50%{height:11px}}
.gd-badge-warn{background:#f59e0b;color:#fff;border-radius:10px;padding:1px 7px;font-size:10.5px}
.gd-myturn{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#fff7ed;border:1.5px solid #ff7a00;border-radius:12px;padding:10px 16px}
.gd-myturn>div:first-child{flex:1;display:flex;flex-direction:column}
.gd-myturn b{color:#c2410c;display:flex;gap:6px;align-items:center}
.gd-myturn small{color:#9a3412;font-size:12px}
.gd-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-top:1px solid var(--dash-border,#e2e8f0);padding-top:12px;margin-top:auto}
.gd-ctl-info{display:flex;gap:10px;align-items:center;font-size:13px;color:#334155;flex:1}
.gd-ctl-info>span{display:inline-flex;gap:6px;align-items:center}
.gd-sep{width:1px;height:18px;background:#e2e8f0}
.gd-conn .gd-signal i{background:#cbd5e1}
.gd-conn.is-good b,.gd-conn.is-good .gd-signal i{color:#16a34a;background:#16a34a}
.gd-conn.is-good b{background:none}
.gd-conn.is-mid b{color:#d97706}.gd-conn.is-mid .gd-signal i{background:#f59e0b}
.gd-conn.is-bad b{color:#dc2626}.gd-conn.is-bad .gd-signal i{background:#dc2626}
.gd-ctl-mid{display:flex;gap:10px;align-items:center;justify-content:center;flex:1}
.gd-ctl-mid .gd-btn,.gd-leave{white-space:nowrap;height:44px;padding:0 18px;border-radius:12px;font-size:14px}
.gd-chip-ai{display:inline-flex;align-items:center;gap:4px;margin-left:2px;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.22);font-size:12px !important;font-weight:800 !important;opacity:1 !important}
.gd-round-btn{width:44px;height:44px;border-radius:50%;border:0;background:#ff7a00;color:#fff;font-size:16px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(255,122,0,.3)}
.gd-round-btn.is-off{background:#e2e8f0;color:#475569;box-shadow:none}
.gd-round-btn:disabled{opacity:.5}
.gd-leave{display:inline-flex;gap:8px;align-items:center;background:#ef4444;color:#fff;border:0;border-radius:10px;padding:10px 18px;font-weight:800;cursor:pointer;margin-left:auto}
.gd-center-sm{text-align:center}
/* transcription panel */
.gd-side{display:flex;flex-direction:column;gap:10px;min-height:520px}
.gd-side-head{display:flex;align-items:center;justify-content:space-between}
.gd-side-head h3{margin:0}
.gd-rt{display:inline-flex;gap:6px;align-items:center;font-size:12px;font-weight:700;color:#334155}
.gd-rt i{width:8px;height:8px;border-radius:50%;background:#16a34a;animation:gdblink 1.4s ease-in-out infinite}
@keyframes gdblink{50%{opacity:.35}}
.gd-tabs{display:grid;grid-template-columns:1fr 1fr;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:3px}
.gd-tabs button{border:0;background:none;border-radius:8px;padding:7px;font-size:13px;font-weight:700;color:#475569;cursor:pointer}
.gd-tabs button.is-on{background:#ff7a00;color:#fff}
.gd-transcript{display:flex;flex-direction:column;gap:10px;overflow-y:auto;overflow-x:hidden;flex:1;max-height:560px;padding-right:6px;scroll-behavior:smooth;scrollbar-width:thin;scrollbar-color:#cbd5e1 transparent;overscroll-behavior:contain}
.gd-transcript::-webkit-scrollbar{width:6px}
.gd-transcript::-webkit-scrollbar-track{background:transparent}
.gd-transcript::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:999px}
.gd-transcript::-webkit-scrollbar-thumb:hover{background:#94a3b8}
.gd-transcript::-webkit-scrollbar-button{display:none;height:0}
.gd-in .gd-transcript{-webkit-mask-image:linear-gradient(transparent 0,#000 12px,#000 calc(100% - 12px),transparent 100%);mask-image:linear-gradient(transparent 0,#000 12px,#000 calc(100% - 12px),transparent 100%);padding-top:4px;padding-bottom:8px}
.gd-timer-ai{display:inline-flex;align-items:center;gap:8px;font-size:20px!important}
.gd-msg{display:flex;gap:10px;border:1px solid #f1f5f9;border-radius:12px;padding:10px}
.gd-msg.is-live{background:#fff7ed;border-color:#fed7aa}
.gd-msg p.is-typing{font-weight:700;font-size:14px;line-height:1.6;background:linear-gradient(90deg,#6d28d9,#7c3aed 55%,#9333ea);-webkit-background-clip:text;background-clip:text;color:transparent}
.gd-msg p.is-typing.is-ai{background-image:linear-gradient(90deg,#6d28d9,#9333ea 55%,#c026d3)}
.gd-caret{display:inline-block;width:2px;height:1.05em;margin-left:3px;vertical-align:-2px;background:#7c3aed;border-radius:1px;animation:gdcaret 1s steps(2,start) infinite}
.gd-msg p.is-ai .gd-caret{background:#9333ea}
@keyframes gdcaret{to{visibility:hidden}}
.gd-msg-av{width:30px;height:30px;border-radius:50%;color:#fff;font-size:11px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}
.gd-av-sm{width:26px;height:26px;font-size:10px}
.gd-msg-body{flex:1;min-width:0}
.gd-msg-top{display:flex;gap:6px;align-items:baseline;font-size:13px}
.gd-msg-top em{color:#ea580c;font-style:normal;font-weight:700;font-size:12px}
.gd-msg-top>span{margin-left:auto;font-size:11.5px;color:#64748b;font-variant-numeric:tabular-nums}
.gd-msg p{margin:4px 0 0;font-size:13px;line-height:1.55;color:#1e293b;overflow-wrap:anywhere}
.gd-saving-tag{color:#94a3b8;font-size:10.5px;font-weight:600}
.gd-order{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px}
.gd-order li{display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:10px;border:1px solid #f1f5f9}
.gd-order li>div{flex:1;display:flex;flex-direction:column;font-size:13px}
.gd-order li small{color:#64748b;font-size:11.5px}
.gd-order li.is-now{background:#fff7ed;border-color:#fed7aa}
.gd-order li.is-now em{color:#ff7a00;font-style:normal;font-weight:800;font-size:11px}
.gd-order li.is-done{opacity:.6}
.gd-ok{color:#16a34a}
`
