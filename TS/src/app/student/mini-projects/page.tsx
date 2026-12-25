import { useCallback, useEffect, useState } from 'react'
import PageMetaData from '@/components/PageMetaData'
import { Card } from 'react-bootstrap'
import { FaFolderOpen, FaCode, FaRobot, FaFileUpload, FaCertificate } from 'react-icons/fa'
import StudentMiniProjects from '@/app/student/college-labs/components/StudentMiniProjects'
import ModulePaywall, { PageLoading, type ModulePlan } from '@/components/ModulePaywall'
import { useAuthContext } from '@/context/useAuthContext'

const MODULE_KEY = 'miniProjects'

const FEATURES = [
  { icon: FaFolderOpen, title: 'Real-world projects', text: 'Web, AI/ML, GIS, AR/VR, IoT and more — pick the one that fits your goal.' },
  { icon: FaCode, title: 'Build in your browser', text: 'A full code workspace with run and build, no setup on your computer.' },
  { icon: FaRobot, title: 'AI hints & code review', text: 'Milestones, hints when you are stuck and an AI review of your work.' },
  { icon: FaCertificate, title: 'Completion certificate', text: 'Submit your deliverables and get a certificate for every finished project.' },
]

/* Mini Projects: on a college site the projects assigned to the student's batch; on eklav.in the Eklav project library.
   A premium module: full plan / institute students, or a 6/12-month purchase. */
const MiniProjectsPage = () => {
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

  return (
    <>
      <PageMetaData title="Intern Projects" />
      {state === 'loading' ? (
        <PageLoading text="Loading Intern Projects…" />
      ) : state === 'locked' && token ? (
        <ModulePaywall
          baseURL={baseURL} token={token} user={user} moduleKey={MODULE_KEY} onUnlocked={check}
          icon={FaFileUpload}
          title="Intern Projects"
          subtitle="Plan, build, document and submit real-world projects — and keep a record of everything you build."
          heading="Build real projects that stand out on your resume"
          lead="Pick a real-world project, build it step by step in your browser with AI help, submit your deliverables and earn a completion certificate."
          features={FEATURES}
          prices={prices}
          planNote="All projects"
          perks={(plan) => ['Every Intern Project in the library', 'Code workspace, AI hints and AI review', 'Completion certificate for each project', `Access for ${plan === '6months' ? '6 months' : '12 months'}`]}
          fullPlanNote="Intern Projects plus every premium module"
        />
      ) : (
        <Card className="bg-transparent border rounded-4">
          <div className="student-mini-projects-page" style={{ padding: '24px 28px 32px' }}>
            <StudentMiniProjects />
          </div>
        </Card>
      )}
    </>
  )
}

export default MiniProjectsPage
