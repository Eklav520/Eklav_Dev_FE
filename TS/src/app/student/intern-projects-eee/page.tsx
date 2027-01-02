import PageMetaData from '@/components/PageMetaData'
import EeeVirtualLabs from '@/app/student/mini-projects-eee/components/EeeVirtualLabs'
import InternProjectsGate from '@/app/student/mini-projects/components/InternProjectsGate'

/* Intern Project EEE: the EEE experiments as tasks, submitted for evaluation. Free practice stays in
   My Colleges → EEE Virtual Labs. Part of the Intern Projects module. */
const InternProjectsEeePage = () => (
  <>
    <PageMetaData title="Intern Project EEE" />
    <InternProjectsGate loadingText="Loading Intern Project EEE…">
      <EeeVirtualLabs mode="experiments" />
    </InternProjectsGate>
  </>
)

export default InternProjectsEeePage
