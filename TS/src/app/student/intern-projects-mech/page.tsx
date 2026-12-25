import PageMetaData from '@/components/PageMetaData'
import MechVirtualLabs from '@/app/student/mini-projects-mech/components/MechVirtualLabs'
import InternProjectsGate from '@/app/student/mini-projects/components/InternProjectsGate'

/* Intern Project Mech: the Mechanical experiments as tasks, submitted for evaluation. Free practice stays in
   My Colleges → Mech Virtual Labs. Part of the Intern Projects module. */
const InternProjectsMechPage = () => (
  <>
    <PageMetaData title="Intern Project Mech" />
    <InternProjectsGate loadingText="Loading Intern Project Mech…">
      <MechVirtualLabs mode="experiments" />
    </InternProjectsGate>
  </>
)

export default InternProjectsMechPage
