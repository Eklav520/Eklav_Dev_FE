import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageMetaData from '@/components/PageMetaData'
import AssessmentConfig from './components/AssessmentConfig'
import { FaClipboardCheck, FaCheckCircle } from 'react-icons/fa'
import { AdminPage, PageHeader } from '@/components/admin-ui'

export default function FinalAssessmentPage() {
  // ?exam=<id> opens that exam directly (Eklav AI links here after creating one)
  const [searchParams] = useSearchParams()
  const [examId, setExamId] = useState<string>(searchParams.get('exam') || "")
  const [examTitle, setExamTitle] = useState<string>("")
  const [examPublished, setExamPublished] = useState(false)

  const handleExamIdChange = (id: string) => {
    setExamId(id)
  }

  const handleConfigSave = (exam: any) => {
    setExamTitle(exam.title || "")
    setExamPublished(!!exam.published)
  }

  return (
    <AdminPage>
      <PageMetaData title="Admin - Assessments" />

      <PageHeader
        icon={FaClipboardCheck}
        title={examId ? <>Exam: <span style={{ color: '#ff9a3c' }}>{examTitle || 'Selected exam'}</span></> : 'Assessment Configuration'}
        badge={examId
          ? examPublished
            ? <span className="aui-badge aui-badge-green"><FaCheckCircle /> Published</span>
            : <span className="aui-badge aui-badge-amber">Draft</span>
          : undefined}
        subtitle={examId
          ? (examPublished ? 'Visible to students · changes apply to the live exam' : 'Draft · students can’t see it until you publish it in step 5')
          : 'Set up a new exam in five steps, or pick an existing one'}
      />

      <AssessmentConfig examId={examId} setExamId={handleExamIdChange} onSave={handleConfigSave} />
    </AdminPage>
  )
}
