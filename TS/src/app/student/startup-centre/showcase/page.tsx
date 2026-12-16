import PageMetaData from '@/components/PageMetaData'
import StartupGate from '@/app/student/startup-centre/components/StartupGate'
import { Card } from 'react-bootstrap'
import { ShowcaseGallery } from '@/app/student/startup-centre/components/Showcase'

/* Innovation Hub → Startup Showcase */
const ShowcasePage = () => (
  <>
    <PageMetaData title="Startup Showcase" />
    <Card className="bg-transparent border rounded-4">
      <StartupGate><ShowcaseGallery /></StartupGate>
    </Card>
  </>
)

export default ShowcasePage
