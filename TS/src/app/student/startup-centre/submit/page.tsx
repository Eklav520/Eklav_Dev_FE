import PageMetaData from '@/components/PageMetaData'
import StartupGate from '@/app/student/startup-centre/components/StartupGate'
import { Card } from 'react-bootstrap'
import IdeaWizard from '@/app/student/startup-centre/components/IdeaWizard'

/* Innovation Hub → Startup Centre */
const IdeaWizardPage = () => (
  <>
    <PageMetaData title="Submit Startup Idea" />
    <Card className="bg-transparent border rounded-4">
      <StartupGate><IdeaWizard /></StartupGate>
    </Card>
  </>
)

export default IdeaWizardPage
