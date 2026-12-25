// Chitti's seat in the GD: a realistic 3D person (the Speaking Practice coach,
// TalkingHead + three.js, all in the browser) sitting at a desk in front of a
// room photo. The page plays Chitti's voice; the avatar lip-syncs to the same
// clip silently. If 3D can't load, the tile keeps its robot icon.
import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { FaRobot } from 'react-icons/fa'
import CoachAvatar3D, { type CoachAvatarHandle, type CoachOutfit, type CoachState } from '../../speaking-practice/components/CoachAvatar3D'
import bgOffice from '../assets/bg-office.webp'
import bgMeeting from '../assets/bg-meeting.webp'
import bgLibrary from '../assets/bg-library.webp'
import bgCollege from '../assets/bg-college.webp'

/* matched to Chitti's voices on the server (gdAI.js CHITTI_VOICES: nova, onyx, shimmer, echo) */
const LOOKS: { gender: 'female' | 'male'; outfit: CoachOutfit; bg: string }[] = [
  { gender: 'female', outfit: 'tshirt', bg: bgOffice },  // Chitti   — nova
  { gender: 'male', outfit: 'blazer', bg: bgMeeting },   // Chitti 2 — onyx
  { gender: 'female', outfit: 'blazer', bg: bgLibrary }, // Chitti 3 — shimmer
  { gender: 'male', outfit: 'tshirt', bg: bgCollege },   // Chitti 4 — echo
]

/** "chitti-2" → 1 */
export const chittiIndex = (userId: string) => Math.max(0, (parseInt(userId.split('-')[1] || '1', 10) || 1) - 1)

export interface ChittiAvatarHandle {
  /** Decode Chitti's clip for lip-sync; resolves when ready (or null if the avatar is not ready). */
  prepare: (audioUrl: string, text: string) => Promise<unknown>
  /** Start the mouth with a prepared clip, when the page's audio starts. */
  start: (clip: unknown) => void
  stop: () => void
}

type Props = { userId: string; state: CoachState }

const ChittiAvatar = forwardRef<ChittiAvatarHandle, Props>(({ userId, state }, ref) => {
  const look = LOOKS[chittiIndex(userId) % LOOKS.length]
  const coach = useRef<CoachAvatarHandle>(null)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)

  useImperativeHandle(ref, () => ({
    prepare: async (url, text) => (coach.current?.isReady() ? coach.current.prepare(url, text) : null),
    start: (clip) => { if (clip) coach.current?.start(clip as any) },
    stop: () => coach.current?.stop(),
  }), [])

  if (failed) return <div className="gd-avatar"><FaRobot /></div>
  return (
    <div className={`gd-chitti3d${ready ? ' is-ready' : ''}`} style={{ backgroundImage: `url(${look.bg})` }}>
      <CoachAvatar3D
        ref={coach}
        gender={look.gender}
        outfit={look.outfit}
        state={state}
        pixelRatio={1}
        loadingLabel="Chitti is joining…"
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
    </div>
  )
})

ChittiAvatar.displayName = 'ChittiAvatar'
export default ChittiAvatar
