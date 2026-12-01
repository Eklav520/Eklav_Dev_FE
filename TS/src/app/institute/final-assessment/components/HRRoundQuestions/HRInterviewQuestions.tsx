// HR round question bank — the shared screen (InterviewQuestionBank) so the Technical and HR
// rounds look and work the same.
import InterviewQuestionBank from '../InterviewQuestions/InterviewQuestionBank'

export default function AdminHRQuestionsUpload({ defaultExamId, readOnly }: { defaultExamId?: string; readOnly?: boolean } = {}) {
  return <InterviewQuestionBank kind="hr" defaultExamId={defaultExamId} readOnly={readOnly} />
}
