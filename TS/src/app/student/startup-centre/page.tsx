import PageMetaData from '@/components/PageMetaData'
import { Card } from 'react-bootstrap'
import StartupHome from '@/app/student/startup-centre/components/StartupHome'

/* Innovation Hub → Startup Centre */
const StartupHomePage = () => (
  <>
    <PageMetaData title="Startup Centre" />
    <Card className="bg-transparent border rounded-4">
      <StartupHome />
    </Card>
  </>
)

export default StartupHomePage
