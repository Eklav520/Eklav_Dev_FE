import PageMetaData from '@/components/PageMetaData'
import StartupReviewCentre from '@/app/startup/review/StartupReviewCentre'

/* Institute admin and faculty admin (faculty see their assigned students' ideas) */
const StartupIdeasPage = () => (
  <>
    <PageMetaData title="Startup Ideas" />
    <StartupReviewCentre mode="college" />
  </>
)

export default StartupIdeasPage
