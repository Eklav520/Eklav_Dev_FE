import PageMetaData from '@/components/PageMetaData'
import StartupGate from '@/app/student/startup-centre/components/StartupGate'
import { Card } from 'react-bootstrap'
import StartupHome from '@/app/student/startup-centre/components/StartupHome'

/* Innovation Hub → Startup Centre */
const StartupHomePage = () => (
  <>
    <PageMetaData title="Startup Centre" />
    <Card className="bg-transparent border rounded-4">
      <StartupGate><StartupHome /></StartupGate>
    </Card>
  </>
)

export default StartupHomePage
