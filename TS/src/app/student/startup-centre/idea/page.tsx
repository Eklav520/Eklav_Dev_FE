import PageMetaData from '@/components/PageMetaData'
import { Card } from 'react-bootstrap'
import IdeaDetail from '@/app/student/startup-centre/components/IdeaDetail'

/* Innovation Hub → Startup Centre */
const IdeaDetailPage = () => (
  <>
    <PageMetaData title="Startup Idea" />
    <Card className="bg-transparent border rounded-4">
      <IdeaDetail />
    </Card>
  </>
)

export default IdeaDetailPage
