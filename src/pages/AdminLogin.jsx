import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import '../styles/auth.css'

export default function AdminLogin() {
    const { loginAdmin } = useAuth()
    const navigate = useNavigate()
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [showPass, setShowPass] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setLoading(true)
        const result = await loginAdmin({ username, password })
        setLoading(false)
        if (result.error) {
            setError(result.error)
        } else {
            navigate('/dashboard/admin')
        }
    }

    return (
        <div className="auth-layout auth-layout--admin">
            {/* Left Panel */}
            <div className="auth-brand auth-brand--admin">
                <div className="brand-content">
                    <div className="brand-logo">
                        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                            <circle cx="24" cy="24" r="24" fill="rgba(251,191,36,0.15)" />
                            <path d="M12 32 C12 20 20 14 24 14 C28 14 36 20 36 32" stroke="#fbbf24" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                            <ellipse cx="24" cy="32" rx="12" ry="4" fill="#fbbf24" opacity="0.8" />
                        </svg>
                        <span className="brand-name">FlourHub</span>
                    </div>
                    <h1 className="brand-tagline">Admin<br />Control Centre</h1>
                    <p className="brand-sub">Manage merchants, monitor registrations, and oversee platform operations in real-time.</p>

                    <div className="admin-features">
                        <div className="admin-feature">
                            <span className="af-icon">⚡</span>
                            <span>Real-time merchant updates</span>
                        </div>
                        <div className="admin-feature">
                            <span className="af-icon">🔒</span>
                            <span>Secure admin access</span>
                        </div>
                        <div className="admin-feature">
                            <span className="af-icon">📊</span>
                            <span>Platform analytics</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Panel */}
            <div className="auth-panel">
                <div className="auth-card auth-card--admin">
                    <div className="auth-header">
                        <div className="admin-badge">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z" />
                            </svg>
                            Admin Access
                        </div>
                        <h2>Administrator Login</h2>
                        <p>Restricted to authorised personnel only</p>
                    </div>

                    <form onSubmit={handleSubmit} className="auth-form" noValidate>
                        <div className="form-group">
                            <label htmlFor="username">Username</label>
                            <input
                                id="username"
                                type="text"
                                placeholder="Enter admin username"
                                value={username}
                                onChange={e => { setUsername(e.target.value); setError('') }}
                                className={`form-input ${error ? 'input-error' : ''}`}
                                autoComplete="username"
                                autoFocus
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="password">Password</label>
                            <div className="input-wrapper">
                                <input
                                    id="password"
                                    type={showPass ? 'text' : 'password'}
                                    placeholder="Enter admin password"
                                    value={password}
                                    onChange={e => { setPassword(e.target.value); setError('') }}
                                    className={`form-input ${error ? 'input-error' : ''}`}
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className="show-pass-btn"
                                    onClick={() => setShowPass(s => !s)}
                                    tabIndex={-1}
                                    aria-label={showPass ? 'Hide password' : 'Show password'}
                                >
                                    {showPass ? (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19M1 1l22 22" />
                                        </svg>
                                    ) : (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="error-banner">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                                </svg>
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="btn-primary btn-primary--admin"
                            disabled={loading || !username || !password}
                        >
                            {loading ? <span className="btn-spinner" /> : 'Access Dashboard'}
                        </button>
                    </form>

                    <div className="auth-footer">
                        <p><Link to="/" className="auth-link auth-link--dim">← Back to Merchant Login</Link></p>
                    </div>
                </div>
            </div>
        </div>
    )
}
