import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Spinner, Button } from './ui'

export default function ProtectedRoute() {
  const { session, profile, loading, signOut } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner label="Starting your workspace…" />
      </div>
    )
  }

  if (!session) {
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />
  }

  if (profile && profile.role === 'customer') {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="card max-w-md p-6 text-center">
          <h2 className="text-lg font-bold">Staff access required</h2>
          <p className="mt-2 text-sm text-slate-500">
            Your account ({profile.email}) is registered as a customer.
            Ask an administrator to grant you staff access.
          </p>
          <Button className="mt-4" variant="outline" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </div>
    )
  }

  return <Outlet />
}