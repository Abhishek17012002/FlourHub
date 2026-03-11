import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function ProtectedRoute({ children, allowedRole }) {
    const { isAuthenticated, role, loading } = useAuth()

    if (loading) {
        return (
            <div className="loading-screen">
                <div className="spinner" />
            </div>
        )
    }

    if (!isAuthenticated) {
        return <Navigate to="/" replace />
    }

    if (allowedRole && role !== allowedRole) {
        if (role === 'admin') return <Navigate to="/dashboard/admin" replace />
        if (role === 'merchant') return <Navigate to="/dashboard/merchant/shop" replace />
        return <Navigate to="/" replace />
    }

    return children
}
