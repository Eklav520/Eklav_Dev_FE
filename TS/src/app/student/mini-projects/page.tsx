import PageMetaData from '@/components/PageMetaData'
import { Card } from 'react-bootstrap'
import StudentMiniProjects from '@/app/student/college-labs/components/StudentMiniProjects'
import InternProjectsGate from './components/InternProjectsGate'

/* Intern Project CSE: on a college site the projects assigned to the student's batch; on eklav.in the Eklav project library.
   A premium module (see InternProjectsGate). */
const MiniProjectsPage = () => (
  <>
    <PageMetaData title="Intern Project CSE" />
    <InternProjectsGate loadingText="Loading Intern Projects…">
      <Card className="bg-transparent border rounded-4">
        <div className="student-mini-projects-page" style={{ padding: '24px 28px 32px' }}>
          <StudentMiniProjects />
        </div>
      </Card>
    </InternProjectsGate>
  </>
)

export default MiniProjectsPage
