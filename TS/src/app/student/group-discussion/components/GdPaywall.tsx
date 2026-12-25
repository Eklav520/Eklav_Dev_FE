// Group Discussion unlock page: shown to students who have no plan and no single GD left.
import { FaUsers, FaRobot, FaChartBar, FaClosedCaptioning } from 'react-icons/fa'
import ModulePaywall, { buyModule, type ModulePlan } from '@/components/ModulePaywall'

export type GdPlan = ModulePlan
export const SINGLE_GD_PRICE = 1400 // paise — matches SINGLE_ATTEMPT_MODULES.groupDiscussion on the server

export const buyGd = (o: { baseURL: string; token: string; user: any; kind: 'plan' | 'single'; plan?: GdPlan }) =>
  buyModule({ ...o, moduleKey: 'groupDiscussion' })

const FEATURES = [
  { icon: FaUsers, title: 'Live GDs with classmates', text: 'Join anyone online from your college, 3 or 5 seats, video and audio.' },
  { icon: FaRobot, title: 'Chitti fills empty seats', text: 'AI participants join when classmates are not online, so a GD always starts.' },
  { icon: FaClosedCaptioning, title: 'Live transcript', text: 'Every point is typed as it is spoken, with 2 rounds of 2-minute turns.' },
  { icon: FaChartBar, title: 'AI score & feedback', text: 'Marks for communication, content, confidence and more, after every GD.' },
]

type Props = { baseURL: string; token: string; user: any; prices: Record<GdPlan, number>; limit: number; onUnlocked: () => void }

export default function GdPaywall({ baseURL, token, user, prices, limit, onUnlocked }: Props) {
  const perMonth = limit || 30
  return (
    <ModulePaywall
      baseURL={baseURL} token={token} user={user} moduleKey="groupDiscussion" onUnlocked={onUnlocked}
      icon={FaUsers}
      title="Group Discussion"
      subtitle="Practise real placement GDs live with classmates and AI, and get scored after every session."
      heading="Everything you need to crack the GD round"
      lead="Join a live discussion any time, speak in 2 rounds of 2-minute turns, and get a detailed score with tips to improve after every GD."
      features={FEATURES}
      prices={prices}
      planNote={`${perMonth} GDs / month`}
      perks={(plan) => [`${perMonth} live Group Discussions every month`, 'AI scoring, feedback and progress tracking', `Access for ${plan === '6months' ? '6 months' : '12 months'}`]}
      single={{ price: SINGLE_GD_PRICE, label: '1 GD', note: 'Single attempt', cta: 'Buy 1 GD', perks: ['One full live Group Discussion', 'AI score and feedback for that GD', 'Used only when your GD starts'] }}
      fullPlanNote="Group Discussion plus every premium module"
    />
  )
}
