import PageMetaData from '@/components/PageMetaData'
import { Card } from 'react-bootstrap'
import PitchEvents from '@/app/student/startup-centre/components/PitchEvents'

/* Innovation Hub → Startup Centre */
const PitchEventsPage = () => (
  <>
    <PageMetaData title="Pitch & Events" />
    <Card className="bg-transparent border rounded-4">
      <PitchEvents />
    </Card>
  </>
)

export default PitchEventsPage
