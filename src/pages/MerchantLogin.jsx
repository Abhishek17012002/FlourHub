import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import PINKeypad from '../components/PINKeypad'
import '../styles/auth.css'

export default function MerchantLogin() {
    const { loginMerchant } = useAuth()
    const navigate = useNavigate()
    const [phone, setPhone] = useState('')
    const [pin, setPin] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (pin.length < 5) {
            setError('Please enter your complete 5-digit PIN')
            return
        }
        setError('')
        setLoading(true)
        const result = await loginMerchant({ phone, pin })
        setLoading(false)
        if (result.error) {
            setError(result.error)
            setPin('')
        } else {
            navigate('/dashboard/merchant/shop')
        }
    }

    // Auto-submit when PIN is complete
    const handlePinChange = (newPin) => {
        setPin(newPin)
        setError('')
    }

    return (
        <div className="auth-layout">
            {/* Left Panel */}
            <div className="auth-brand">
                <div className="brand-content">
                    <div className="brand-logo">
                        <svg width="44" height="44" viewBox="0 0 48 48" fill="none">
                            <circle cx="24" cy="24" r="24" fill="rgba(251,191,36,0.15)" />
                            <path d="M12 32 C12 20 20 14 24 14 C28 14 36 20 36 32" stroke="#fbbf24" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                            <ellipse cx="24" cy="32" rx="12" ry="4" fill="#fbbf24" opacity="0.9" />
                        </svg>
                        <span className="brand-name">FlourHub</span>
                    </div>

                    <h1 className="brand-tagline">Your Mill,<br />Our Platform.</h1>

                    <p className="brand-sub">Connect with customers, manage orders,<br className="brand-sub-br" /> and grow your flour mill business.</p>

                    <div className="brand-cta">
                        <a href="/signup" className="brand-btn brand-btn--primary">
                            Get Started
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M5 12h14M12 5l7 7-7 7" />
                            </svg>
                        </a>
                        <a href="#demo" className="brand-btn brand-btn--outline">Book Demo</a>
                    </div>

                    <div className="brand-stats">
                        <div className="stat">
                            <span className="stat-value">500+</span>
                            <span className="stat-label">Mills</span>
                        </div>
                        <div className="stat-div" />
                        <div className="stat">
                            <span className="stat-value">24/7</span>
                            <span className="stat-label">Support</span>
                        </div>
                        <div className="stat-div" />
                        <div className="stat">
                            <span className="stat-value">Real-time</span>
                            <span className="stat-label">Orders</span>
                        </div>
                    </div>
                </div>

                <div className="brand-illustration-wrap">
                    <img
                        src="/flour-mill.png"
                        alt="Flour mill machine illustration"
                        className="brand-illustration"
                        draggable={false}
                    />
                </div>
            </div>

            {/* Right Panel */}
            <div className="auth-panel">
                <div className="auth-card">
                    <div className="auth-header">
                        <h2>Welcome Back</h2>
                        <p>Sign in to your merchant account</p>
                    </div>

                    <form onSubmit={handleSubmit} className="auth-form" noValidate>
                        <div className="form-group">
                            <label htmlFor="phone">Phone Number</label>
                            <input
                                id="phone"
                                type="tel"
                                placeholder="Enter your 10-digit phone"
                                value={phone}
                                onChange={(e) => {
                                    const v = e.target.value.replace(/\D/g, '').slice(0, 10)
                                    setPhone(v)
                                    setError('')
                                }}
                                className={`form-input ${error && !phone ? 'input-error' : ''}`}
                                inputMode="numeric"
                                autoComplete="tel"
                                maxLength={10}
                            />
                        </div>

                        <div className="form-group">
                            <label>Security PIN</label>
                            <PINKeypad pin={pin} onChange={handlePinChange} maxLength={5} />
                        </div>

                        {error && (
                            <div className="error-banner">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={loading || pin.length < 5 || phone.length < 10}
                        >
                            {loading ? <span className="btn-spinner" /> : 'Sign In'}
                        </button>
                    </form>

                    <div className="auth-footer">
                        <p>New merchant? <Link to="/signup" className="auth-link">Create account</Link></p>
                        <p><Link to="/admin" className="auth-link auth-link--dim">Admin login →</Link></p>
                    </div>
                </div>
            </div>
        </div>
    )
}
