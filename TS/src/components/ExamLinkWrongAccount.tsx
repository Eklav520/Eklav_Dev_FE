import { Link } from 'react-router-dom'
import { FiUserX } from 'react-icons/fi'
import { useAuthContext } from '@/context/useAuthContext'

/** Shown when a shared exam link is opened while signed in with an account that isn't a student's. */
const ExamLinkWrongAccount = () => {
  const { user, removeSession } = useAuthContext()
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#f1f5f9' }}>
      <div style={{ width: '100%', maxWidth: 440, padding: '32px 28px', borderRadius: 16, background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 12px 32px rgba(15,23,42,0.08)', textAlign: 'center' }}>
        <span style={{ display: 'inline-grid', placeItems: 'center', width: 56, height: 56, borderRadius: 16, background: '#fff3e8', color: '#c2540a' }}><FiUserX size={26} /></span>
        <h1 style={{ margin: '16px 0 8px', fontSize: 20, fontWeight: 700, color: '#0f172a' }}>This exam link is for students</h1>
        <p style={{ margin: '0 0 22px', fontSize: 14, lineHeight: 1.55, color: '#475569', overflowWrap: 'anywhere' }}>
          You are signed in{user?.email ? <> as <b>{user.email}</b></> : ''}, which is not a student account. Sign in with a student account to open the exam.
        </p>
        <button type="button" onClick={removeSession} style={{ width: '100%', padding: '11px 16px', border: 0, borderRadius: 10, background: '#c2540a', color: '#fff', fontSize: 14, fontWeight: 600 }}>
          Sign out and use a student account
        </button>
        <Link to="/" style={{ display: 'inline-block', marginTop: 14, fontSize: 13.5, color: '#475569' }}>Go to the home page</Link>
      </div>
    </div>
  )
}

export default ExamLinkWrongAccount
