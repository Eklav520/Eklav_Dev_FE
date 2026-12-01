// Technical round question bank — the shared screen (InterviewQuestionBank) so the Technical and
// HR rounds look and work the same. apiBase is kept for older callers.
import InterviewQuestionBank from './InterviewQuestionBank'

type IQProps = { apiBase?: 'tr' | 'hr'; defaultExamId?: string; readOnly?: boolean }

export default function AdminInterviewQuestionsUpload({ apiBase = 'tr', defaultExamId, readOnly }: IQProps) {
  return <InterviewQuestionBank kind={apiBase} defaultExamId={defaultExamId} readOnly={readOnly} />
}
