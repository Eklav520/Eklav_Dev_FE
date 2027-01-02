import { Navigate, useLocation } from "react-router-dom"
import { useAuthContext } from "@/context/useAuthContext"
import { isExamLink, signInPathFrom } from "@/utils/examLink"
import ExamLinkWrongAccount from "@/components/ExamLinkWrongAccount"

interface Props {
  children: JSX.Element
  allowedRoles: string[]
}

const ProtectedRoute = ({ children, allowedRoles }: Props) => {
  const { user, isAuthenticated } = useAuthContext()
  const { pathname, search } = useLocation()
  const here = pathname + search

  // 🔐 Not logged in (a shared exam link is opened again after signing in)
  if (!isAuthenticated) {
    return <Navigate to={signInPathFrom(here)} replace />
  }

  // 🚫 Role not allowed
  if (!user?.role || !allowedRoles.includes(user.role)) {
    if (user?.role && isExamLink(here)) return <ExamLinkWrongAccount />
    console.warn("⛔ Unauthorized access attempt:", user?.role)
    return <Navigate to="/" replace /> // or RoleRedirect
  }

  return children
}

export default ProtectedRoute