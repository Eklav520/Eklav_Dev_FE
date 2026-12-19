import PageMetaData from '@/components/PageMetaData'
import { Card } from 'react-bootstrap'
import StudentMiniProjects from '@/app/student/college-labs/components/StudentMiniProjects'

/* Mini Projects: on a college site the projects assigned to the student's batch; on eklav.in the Eklav project library */
const MiniProjectsPage = () => (
  <>
    <PageMetaData title="Intern Projects" />
    <Card className="bg-transparent border rounded-4">
      <div className="student-mini-projects-page" style={{ padding: "24px 28px 32px" }}>
        <StudentMiniProjects />
      </div>
    </Card>
  </>
)

export default MiniProjectsPage
