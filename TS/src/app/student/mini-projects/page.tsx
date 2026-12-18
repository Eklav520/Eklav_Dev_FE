import PageMetaData from '@/components/PageMetaData'
import { Card } from 'react-bootstrap'
import StudentMiniProjects from '@/app/student/college-labs/components/StudentMiniProjects'

/* My Colleges → Mini Projects: the projects assigned to the student's batch (was a tab in College Labs) */
const MiniProjectsPage = () => (
  <>
    <PageMetaData title="Mini Projects - CSE" />
    <Card className="bg-transparent border rounded-4">
      <div className="student-mini-projects-page" style={{ padding: "24px 28px 32px" }}>
        <StudentMiniProjects />
      </div>
    </Card>
  </>
)

export default MiniProjectsPage
