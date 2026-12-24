import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/** Wrap routes that require authentication */
export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loader"><div className="spinner dark" /></div>
  if (!user)   return <Navigate to="/login" replace />
  return children
}

/** Wrap routes that require admin role */
export function AdminRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loader"><div className="spinner dark" /></div>
  if (!user)            return <Navigate to="/login"     replace />
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />
  return children
}

/** Redirect logged-in users away from auth pages */
export function GuestRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-loader"><div className="spinner dark" /></div>
  if (user) return <Navigate to="/dashboard" replace />
  return children
}
