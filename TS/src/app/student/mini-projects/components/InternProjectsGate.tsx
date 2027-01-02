import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { FaFolderOpen, FaCode, FaRobot, FaFileUpload, FaCertificate } from 'react-icons/fa'
import ModulePaywall, { PageLoading, type ModulePlan } from '@/components/ModulePaywall'
import { useAuthContext } from '@/context/useAuthContext'

const MODULE_KEY = 'miniProjects'

const FEATURES = [
  { icon: FaFolderOpen, title: 'Real-world projects', text: 'CSE projects (Web, AI/ML, IoT …), ECE experiments (circuits, DSP, embedded, VLSI), EEE experiments (circuits, machines, power electronics) and Mech experiments (CAD, simulation, thermal, CNC).' },
  { icon: FaCode, title: 'Build in your browser', text: 'A code workspace and circuit / lab simulators, no setup on your computer.' },
  { icon: FaRobot, title: 'AI hints & review', text: 'Milestones, hints when you are stuck and an AI review of your work.' },
  { icon: FaCertificate, title: 'Submit & get evaluated', text: 'Submit your work with results and keep a record of everything you build.' },
]

/* Intern Projects (CSE, ECE, EEE and Mech) are one premium module: full plan / institute students, or a 6/12-month purchase.
   Shows the loading card, the paywall when locked, or the page. */
const InternProjectsGate = ({ loadingText, children }: { loadingText: string; children: ReactNode }) => {
  const { user } = useAuthContext()
  const baseURL = import.meta.env.VITE_API_BASE_URL as string
  const token = user?.token as string | undefined
  const [state, setState] = useState<'loading' | 'open' | 'locked'>('loading')
  const [prices, setPrices] = useState<Record<ModulePlan, number>>({ '6months': 39900, '12months': 59900 })

  const check = useCallback(() => {
    if (!token) return
    fetch(`${baseURL}/api/student/module-access`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) throw new Error(d.message)
        const mod = d.modules?.[MODULE_KEY]
        if (mod?.plans) setPrices({ '6months': mod.plans['6months'] ?? 39900, '12months': mod.plans['12months'] ?? 59900 })
        setState(d.fullAccess || mod?.active ? 'open' : 'locked')
      })
      // if the check itself fails, show the page — the backend still enforces the module
      .catch(() => setState('open'))
  }, [baseURL, token])
  useEffect(check, [check])

  if (state === 'loading') return <PageLoading text={loadingText} />
  if (state === 'locked' && token)
    return (
      <ModulePaywall
        baseURL={baseURL} token={token} user={user} moduleKey={MODULE_KEY} onUnlocked={check}
        icon={FaFileUpload}
        title="Intern Projects"
        subtitle="Plan, build, document and submit real-world projects and experiments — and keep a record of everything you build."
        heading="Build real projects that stand out on your resume"
        lead="Pick a CSE project or an ECE, EEE or Mech experiment, build it step by step in your browser with AI help and submit it for evaluation."
        features={FEATURES}
        prices={prices}
        planNote="CSE + ECE + EEE + Mech"
        perks={(plan) => ['Every CSE Intern Project in the library', 'Every ECE, EEE and Mech experiment, submitted for evaluation', 'Workspaces, simulators, AI hints and AI review', `Access for ${plan === '6months' ? '6 months' : '12 months'}`]}
        fullPlanNote="Intern Projects plus every premium module"
      />
    )
  return <>{children}</>
}

export default InternProjectsGate
