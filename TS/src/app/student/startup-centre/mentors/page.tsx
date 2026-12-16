import PageMetaData from '@/components/PageMetaData'
import StartupGate from '@/app/student/startup-centre/components/StartupGate'
import { Card } from 'react-bootstrap'
import { Navigate } from 'react-router-dom'
import MentorConnect from '@/app/student/startup-centre/components/MentorConnect'
import { MENTOR_CONNECT_ENABLED } from '@/app/startup/startupShared'

/* Innovation Hub → Startup Centre (hidden for now: redirects to the Startup Centre home) */
const MentorConnectPage = () => {
  if (!MENTOR_CONNECT_ENABLED) return <Navigate to="/student/startup-centre" replace />
  return (
    <>
      <PageMetaData title="Mentor Connect" />
      <Card className="bg-transparent border rounded-4">
        <StartupGate><MentorConnect /></StartupGate>
      </Card>
    </>
  )
}

export default MentorConnectPage
