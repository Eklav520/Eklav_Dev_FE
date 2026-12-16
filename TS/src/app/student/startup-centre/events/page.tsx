import PageMetaData from '@/components/PageMetaData'
import StartupGate from '@/app/student/startup-centre/components/StartupGate'
import { Card } from 'react-bootstrap'
import PitchEvents from '@/app/student/startup-centre/components/PitchEvents'

/* Innovation Hub → Startup Centre */
const PitchEventsPage = () => (
  <>
    <PageMetaData title="Pitch & Events" />
    <Card className="bg-transparent border rounded-4">
      <StartupGate><PitchEvents /></StartupGate>
    </Card>
  </>
)

export default PitchEventsPage
