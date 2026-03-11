import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import PINKeypad from '../components/PINKeypad'
import '../styles/auth.css'

const STEPS = ['details', 'pin', 'confirm']

export default function MerchantSignup() {
    const { signupMerchant } = useAuth()
    const navigate = useNavigate()
    const [step, setStep] = useState(0)
    const [form, setForm] = useState({
        fullName: '',
        shopName: '',
        addressLine1: '',
        area: '',
        city: '',
        state: '',
        pincode: '',
        landmark: '',
        phone: '',
    })
    const [pin, setPin] = useState('')
    const [confirmPin, setConfirmPin] = useState('')
    const [errors, setErrors] = useState({})
    const [loading, setLoading] = useState(false)
    const [serverError, setServerError] = useState('')
    const [locating, setLocating] = useState(false)

    const updateField = (field, value) => {
        setForm(f => ({ ...f, [field]: value }))
        setErrors(e => ({ ...e, [field]: '' }))
    }

    const useCurrentLocation = () => {
        if (!navigator.geolocation) return
        setLocating(true)
        navigator.geolocation.getCurrentPosition(
            async ({ coords }) => {
                try {
                    const res = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?lat=${coords.latitude}&lon=${coords.longitude}&format=json`,
                        { headers: { 'Accept-Language': 'en' } }
                    )
                    const data = await res.json()
                    const addr = data.address || {}
                    setForm(f => ({
                        ...f,
                        addressLine1: [addr.house_number, addr.road].filter(Boolean).join(' ') || f.addressLine1,
                        area: addr.suburb || addr.neighbourhood || addr.quarter || addr.county || f.area,
                        city: addr.city || addr.town || addr.village || f.city,
                        state: addr.state || f.state,
                        pincode: addr.postcode || f.pincode,
                    }))
                    setErrors(e => ({
                        ...e,
                        addressLine1: '', area: '', city: '', state: '', pincode: ''
                    }))
                } catch { /* silently ignore */ }
                finally { setLocating(false) }
            },
            () => setLocating(false),
            { timeout: 8000 }
        )
    }

    const validateStep0 = () => {
        const newErrors = {}
        if (!form.fullName.trim()) newErrors.fullName = 'Full name is required'
        if (!form.shopName.trim()) newErrors.shopName = 'Shop name is required'
        if (!form.addressLine1.trim()) newErrors.addressLine1 = 'Address Line 1 is required'
        if (!form.area.trim()) newErrors.area = 'Area / Locality is required'
        if (!form.city.trim()) newErrors.city = 'City is required'
        if (!form.state.trim()) newErrors.state = 'State is required'
        if (!form.pincode.trim()) newErrors.pincode = 'Pincode is required'
        else if (!/^\d{6}$/.test(form.pincode.trim())) newErrors.pincode = 'Pincode must be exactly 6 digits'
        if (!form.phone.trim()) newErrors.phone = 'Phone number is required'
        else if (!/^\d{10}$/.test(form.phone.trim())) newErrors.phone = 'Phone must be exactly 10 digits'
        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    const handleNextStep = () => {
        if (step === 0) {
            if (validateStep0()) setStep(1)
        } else if (step === 1) {
            if (pin.length < 5) {
                setErrors({ pin: 'Please enter all 5 digits' })
                return
            }
            setStep(2)
        }
    }

    const handlePrevStep = () => {
        setStep(s => Math.max(0, s - 1))
        setServerError('')
    }

    const buildShopAddress = () => {
        const parts = [
            form.addressLine1.trim(),
            form.area.trim(),
            form.city.trim(),
            form.state.trim() + (form.pincode.trim() ? ' - ' + form.pincode.trim() : ''),
        ]
        if (form.landmark.trim()) parts.push('Near ' + form.landmark.trim())
        return parts.join(', ')
    }

    const handleSubmit = async () => {
        if (confirmPin !== pin) {
            setErrors({ confirmPin: 'PINs do not match. Please try again.' })
            setConfirmPin('')
            return
        }
        setLoading(true)
        setServerError('')
        const shopAddress = buildShopAddress()
        const result = await signupMerchant({ ...form, shopAddress, pin })
        setLoading(false)
        if (result.error) {
            setServerError(result.error)
        } else {
            navigate('/dashboard/merchant/shop')
        }
    }

    return (
        <div className="auth-layout">
            {/* Left Brand Panel */}
            <div className="auth-brand">
                <div className="brand-content">
                    <div className="brand-logo">
                        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                            <circle cx="24" cy="24" r="24" fill="rgba(251,191,36,0.15)" />
                            <path d="M12 32 C12 20 20 14 24 14 C28 14 36 20 36 32" stroke="#fbbf24" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                            <ellipse cx="24" cy="32" rx="12" ry="4" fill="#fbbf24" opacity="0.8" />
                        </svg>
                        <span className="brand-name">FlourHub</span>
                    </div>
                    <h1 className="brand-tagline">Join the Network</h1>
                    <p className="brand-sub">Register your flour mill and start receiving orders today.</p>

                    {/* Step Indicator */}
                    <div className="step-indicators">
                        {['Your Details', 'Set PIN', 'Confirm PIN'].map((label, i) => (
                            <div key={i} className={`step-item ${step === i ? 'active' : ''} ${step > i ? 'done' : ''}`}>
                                <div className="step-circle">{step > i ? '✓' : i + 1}</div>
                                <span>{label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Right Panel */}
            <div className="auth-panel">
                <div className="auth-card">
                    {/* Step 0: Details */}
                    {step === 0 && (
                        <>
                            <div className="auth-header">
                                <h2>Create Account</h2>
                                <p>Fill in your business details</p>
                            </div>
                            <div className="auth-form">
                                <div className="form-group">
                                    <label htmlFor="fullName">Full Name</label>
                                    <input
                                        id="fullName"
                                        type="text"
                                        placeholder="John Doe"
                                        value={form.fullName}
                                        onChange={e => updateField('fullName', e.target.value)}
                                        className={`form-input ${errors.fullName ? 'input-error' : ''}`}
                                        autoComplete="name"
                                    />
                                    {errors.fullName && <span className="field-error">{errors.fullName}</span>}
                                </div>

                                <div className="form-group">
                                    <label htmlFor="shopName">Shop Name</label>
                                    <input
                                        id="shopName"
                                        type="text"
                                        placeholder="Sunrise Flour Mill"
                                        value={form.shopName}
                                        onChange={e => updateField('shopName', e.target.value)}
                                        className={`form-input ${errors.shopName ? 'input-error' : ''}`}
                                    />
                                    {errors.shopName && <span className="field-error">{errors.shopName}</span>}
                                </div>

                                {/* ── Shop Address ─────────────────────────── */}
                                <div className="address-section-label">Shop Address</div>

                                <button
                                    type="button"
                                    className={`btn-location ${locating ? 'btn-location--loading' : ''}`}
                                    onClick={useCurrentLocation}
                                    disabled={locating}
                                >
                                    {locating
                                        ? <><span className="loc-spinner" /> Detecting…</>
                                        : <>
                                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                                <circle cx="12" cy="12" r="3" />
                                                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                                                <circle cx="12" cy="12" r="9" />
                                            </svg>
                                            Use current location
                                        </>}
                                </button>

                                <div className="form-group">
                                    <label htmlFor="addressLine1">Address Line 1 <span className="req-star">*</span></label>
                                    <input
                                        id="addressLine1"
                                        type="text"
                                        placeholder="Shop No / Building / Street"
                                        value={form.addressLine1}
                                        onChange={e => updateField('addressLine1', e.target.value)}
                                        className={`form-input ${errors.addressLine1 ? 'input-error' : ''}`}
                                        autoComplete="address-line1"
                                    />
                                    {errors.addressLine1 && <span className="field-error">{errors.addressLine1}</span>}
                                </div>

                                <div className="form-group">
                                    <label htmlFor="area">Area / Locality <span className="req-star">*</span></label>
                                    <input
                                        id="area"
                                        type="text"
                                        placeholder="e.g. Karol Bagh, Sadar Bazaar"
                                        value={form.area}
                                        onChange={e => updateField('area', e.target.value)}
                                        className={`form-input ${errors.area ? 'input-error' : ''}`}
                                        autoComplete="address-level3"
                                    />
                                    {errors.area && <span className="field-error">{errors.area}</span>}
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="city">City <span className="req-star">*</span></label>
                                        <input
                                            id="city"
                                            type="text"
                                            placeholder="e.g. Delhi"
                                            value={form.city}
                                            onChange={e => updateField('city', e.target.value)}
                                            className={`form-input ${errors.city ? 'input-error' : ''}`}
                                            autoComplete="address-level2"
                                        />
                                        {errors.city && <span className="field-error">{errors.city}</span>}
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="state">State <span className="req-star">*</span></label>
                                        <input
                                            id="state"
                                            type="text"
                                            placeholder="e.g. Delhi"
                                            value={form.state}
                                            onChange={e => updateField('state', e.target.value)}
                                            className={`form-input ${errors.state ? 'input-error' : ''}`}
                                            autoComplete="address-level1"
                                        />
                                        {errors.state && <span className="field-error">{errors.state}</span>}
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label htmlFor="pincode">Pincode <span className="req-star">*</span></label>
                                        <input
                                            id="pincode"
                                            type="text"
                                            inputMode="numeric"
                                            placeholder="6-digit pincode"
                                            value={form.pincode}
                                            onChange={e => updateField('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
                                            className={`form-input ${errors.pincode ? 'input-error' : ''}`}
                                            maxLength={6}
                                            autoComplete="postal-code"
                                        />
                                        {errors.pincode && <span className="field-error">{errors.pincode}</span>}
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="landmark">Landmark <span className="opt-label">(optional)</span></label>
                                        <input
                                            id="landmark"
                                            type="text"
                                            placeholder="Near metro / school"
                                            value={form.landmark}
                                            onChange={e => updateField('landmark', e.target.value)}
                                            className="form-input"
                                        />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="phone">Phone Number</label>
                                    <input
                                        id="phone"
                                        type="tel"
                                        placeholder="10-digit mobile number"
                                        value={form.phone}
                                        onChange={e => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                                        className={`form-input ${errors.phone ? 'input-error' : ''}`}
                                        inputMode="numeric"
                                        maxLength={10}
                                    />
                                    {errors.phone && <span className="field-error">{errors.phone}</span>}
                                </div>

                                <button type="button" className="btn-primary" onClick={handleNextStep}>
                                    Next: Set PIN →
                                </button>
                            </div>
                        </>
                    )}

                    {/* Step 1: Set PIN */}
                    {step === 1 && (
                        <>
                            <div className="auth-header">
                                <h2>Set Your PIN</h2>
                                <p>Choose a secure 5-digit security PIN</p>
                            </div>
                            <div className="auth-form">
                                <PINKeypad
                                    pin={pin}
                                    onChange={(p) => { setPin(p); setErrors({}) }}
                                    maxLength={5}
                                />
                                {errors.pin && <div className="error-banner">{errors.pin}</div>}
                                <div className="btn-row">
                                    <button type="button" className="btn-secondary" onClick={handlePrevStep}>← Back</button>
                                    <button type="button" className="btn-primary" onClick={handleNextStep} disabled={pin.length < 5}>
                                        Next: Confirm →
                                    </button>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Step 2: Confirm PIN */}
                    {step === 2 && (
                        <>
                            <div className="auth-header">
                                <h2>Confirm PIN</h2>
                                <p>Enter your PIN again to confirm</p>
                            </div>
                            <div className="auth-form">
                                <PINKeypad
                                    pin={confirmPin}
                                    onChange={(p) => { setConfirmPin(p); setErrors({}) }}
                                    maxLength={5}
                                />
                                {errors.confirmPin && <div className="error-banner">{errors.confirmPin}</div>}
                                {serverError && <div className="error-banner">{serverError}</div>}
                                <div className="btn-row">
                                    <button type="button" className="btn-secondary" onClick={handlePrevStep}>← Back</button>
                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={handleSubmit}
                                        disabled={loading || confirmPin.length < 5}
                                    >
                                        {loading ? <span className="btn-spinner" /> : 'Create Account'}
                                    </button>
                                </div>
                            </div>
                        </>
                    )}

                    <div className="auth-footer">
                        <p>Already registered? <Link to="/" className="auth-link">Sign in</Link></p>
                    </div>
                </div>
            </div>
        </div>
    )
}
