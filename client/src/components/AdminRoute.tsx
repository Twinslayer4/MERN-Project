import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { getSession } from '../utils/session'

interface AdminRouteProps {
  children: ReactNode
}

function AdminRoute({ children }: AdminRouteProps) {
  const session = getSession()

  if (!session) {
    return <Navigate to="/login" replace />
  }

  if (session.user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

export default AdminRoute