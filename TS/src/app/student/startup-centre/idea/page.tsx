import PageMetaData from '@/components/PageMetaData'
import StartupGate from '@/app/student/startup-centre/components/StartupGate'
import { Card } from 'react-bootstrap'
import IdeaDetail from '@/app/student/startup-centre/components/IdeaDetail'

/* Innovation Hub → Startup Centre */
const IdeaDetailPage = () => (
  <>
    <PageMetaData title="Startup Idea" />
    <Card className="bg-transparent border rounded-4">
      <StartupGate><IdeaDetail /></StartupGate>
    </Card>
  </>
)

export default IdeaDetailPage
