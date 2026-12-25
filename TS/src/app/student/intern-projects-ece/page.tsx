import PageMetaData from '@/components/PageMetaData'
import EceVirtualLabs from '@/app/student/mini-projects-ece/components/EceVirtualLabs'
import InternProjectsGate from '@/app/student/mini-projects/components/InternProjectsGate'

/* Intern Project ECE: the ECE guided experiments as tasks — build each one from an empty canvas and submit it with
   its results for evaluation. Free practice stays in My Colleges → ECE Virtual Labs. Part of the Intern Projects module. */
const InternProjectsEcePage = () => (
  <>
    <PageMetaData title="Intern Project ECE" />
    <InternProjectsGate loadingText="Loading Intern Project ECE…">
      <EceVirtualLabs mode="experiments" />
    </InternProjectsGate>
  </>
)

export default InternProjectsEcePage
