import PageMetaData from '@/components/PageMetaData'
import StartupGate from '@/app/student/startup-centre/components/StartupGate'
import { Card } from 'react-bootstrap'
import { ShowcaseDetailView } from '@/app/student/startup-centre/components/Showcase'

/* Innovation Hub → Startup Showcase → one launched startup */
const ShowcaseDetailPage = () => (
  <>
    <PageMetaData title="Startup Showcase" />
    <Card className="bg-transparent border rounded-4">
      <StartupGate><ShowcaseDetailView /></StartupGate>
    </Card>
  </>
)

export default ShowcaseDetailPage
