import { useState } from 'react'
import { FaFileExcel, FaListUl, FaUserTie } from 'react-icons/fa'
import PageMetaData from '@/components/PageMetaData'
import { AdminPage, PageHeader, Tabs } from '@/components/admin-ui'
import { UPLOAD_CSS } from '../aptitudeQuestionsUpload/components/UploadParts'
import InterviewQuestions from './components/InterviewQuestions'
import QuestionBank from './components/QuestionBank'

type ViewMode = 'upload' | 'bank'

const SelfInterview = () => {
  const [view, setView] = useState<ViewMode>('upload')

  return (
    <AdminPage>
      <PageMetaData title="Self Interview" />
      <PageHeader
        icon={FaUserTie}
        title="Self Interview"
        subtitle="Manage the questions students practise in self interviews"
        actions={
          <Tabs<ViewMode>
            value={view}
            onChange={setView}
            items={[
              { value: 'upload', label: 'Upload Questions', icon: FaFileExcel },
              { value: 'bank', label: 'Question Bank', icon: FaListUl },
            ]}
          />
        }
      />
      {/* The bank remounts on every visit, so it always shows the latest upload */}
      {view === 'upload' ? <InterviewQuestions /> : <QuestionBank />}
      <style>{UPLOAD_CSS}</style>
    </AdminPage>
  )
}

export default SelfInterview
