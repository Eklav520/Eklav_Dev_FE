/* The link an admin shares for one exam, and what happens around signing in from it.

   The link opens the student's Final Assessment page with that exam. Someone who isn't signed in
   is sent to the sign-in page first and comes back to the exam afterwards. */

const EXAM_PAGE = '/student/final-assessment'

const examPath = (examId: string) => `${EXAM_PAGE}?exam=${encodeURIComponent(examId)}`

/** Full address to share. It uses the site the admin is on, so college admins share their own college's site. */
export const examShareLink = (examId: string) => `${window.location.origin}${examPath(examId)}`

/** True for the address of one exam, e.g. /student/final-assessment?exam=123 */
export const isExamLink = (path?: string | null): boolean => {
  const [page, query = ''] = (path || '').split('?')
  return page.replace(/\/+$/, '') === EXAM_PAGE && !!new URLSearchParams(query).get('exam')
}

/** Sign-in address for someone who has to sign in at `path`: a shared exam is remembered, other pages aren't. */
export const signInPathFrom = (path: string) =>
  isExamLink(path) ? `/auth/sign-in?redirectTo=${encodeURIComponent(path)}` : '/auth/sign-in'

/** Where `redirectTo` may send this role after signing in, or null to use the role's own dashboard. */
export const allowedRedirect = (path: string | null, role?: string): string | null => {
  // only pages of this site
  if (!path || !/^\/(?![/\\])/.test(path)) return null
  if (path.startsWith('/student/') && role?.toLowerCase() !== 'student') return isExamLink(path) ? path : null
  return path
}
