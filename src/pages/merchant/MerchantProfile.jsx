import bcrypt from 'bcryptjs'
import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../contexts/AuthContext'
import MerchantSidebar from '../../components/MerchantSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import PINKeypad from '../../components/PINKeypad'
import '../../styles/auth.css'
import '../../styles/dashboard.css'
import { MapPin, Edit3, Save, X, Lock, CheckCircle, AlertCircle, Camera, ChevronRight, ChevronLeft } from 'lucide-react'

export default function MerchantProfile() {
    const { user, merchantProfile, persistSession } = useAuth()

    // View vs Edit Mode
    const [isEditing, setIsEditing] = useState(false)
    const [isChangingPin, setIsChangingPin] = useState(false)

    // Loading & Status
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [locating, setLocating] = useState(false)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    // Form State
    const [form, setForm] = useState({
        fullName: '',
        shopName: '',
        addressLine1: '',
        area: '',
        city: '',
        state: '',
        pincode: '',
        landmark: '',
        profileImageUrl: ''
    })
    const [errors, setErrors] = useState({})

    // PIN Change State
    const [pinData, setPinData] = useState({
        currentPin: '',
        newPin: '',
        confirmPin: ''
    })
    const [pinStep, setPinStep] = useState(0) // 0: Current, 1: New, 2: Confirm
    const [pinErrors, setPinErrors] = useState('')

    // Fetch Initial Data
    useEffect(() => {
        const fetchProfileData = async () => {
            if (!user || !merchantProfile) return
            setLoading(true)

            // Get fresh data from DB just in case
            const { data: userData } = await supabase
                .from('users')
                .select('full_name, phone')
                .eq('id', user.id)
                .single()

            const { data: merchantData } = await supabase
                .from('merchants')
                .select('*')
                .eq('id', merchantProfile.id)
                .single()

            if (userData && merchantData) {
                setForm({
                    fullName: userData.full_name || '',
                    shopName: merchantData.shop_name || '',
                    addressLine1: merchantData.address_line1 || '',
                    area: merchantData.area || '',
                    city: merchantData.city || '',
                    state: merchantData.state || '',
                    pincode: merchantData.pincode || '',
                    landmark: merchantData.landmark || '',
                    profileImageUrl: merchantData.profile_image_url || ''
                })
            }
            setLoading(false)
        }

        fetchProfileData()
    }, [user, merchantProfile])

    const showToast = (message, type = 'success') => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 3000)
    }

    // --- Profile Editing Logic ---
    const updateField = (field, value) => {
        setForm(f => ({ ...f, [field]: value }))
        if (errors[field]) setErrors(e => ({ ...e, [field]: '' }))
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
                        ...e, addressLine1: '', area: '', city: '', state: '', pincode: ''
                    }))
                    showToast('Location updated')
                } catch {
                    showToast('Failed to get location', 'error')
                }
                finally { setLocating(false) }
            },
            () => {
                setLocating(false)
                showToast('Location permission denied', 'error')
            },
            { timeout: 8000 }
        )
    }

    const validateProfile = () => {
        const newErrors = {}
        if (!form.fullName.trim()) newErrors.fullName = 'Required'
        if (!form.shopName.trim()) newErrors.shopName = 'Required'
        if (!form.addressLine1.trim()) newErrors.addressLine1 = 'Required'
        if (!form.area.trim()) newErrors.area = 'Required'
        if (!form.city.trim()) newErrors.city = 'Required'
        if (!form.state.trim()) newErrors.state = 'Required'
        if (!form.pincode.trim()) newErrors.pincode = 'Required'
        else if (!/^\d{6}$/.test(form.pincode.trim())) newErrors.pincode = 'Must be 6 digits'

        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    const buildFullAddress = () => {
        const parts = [
            form.addressLine1.trim(),
            form.area.trim(),
            form.city.trim(),
            form.state.trim() + (form.pincode.trim() ? ' - ' + form.pincode.trim() : ''),
        ]
        if (form.landmark.trim()) parts.push('Near ' + form.landmark.trim())
        return parts.join(', ')
    }

    const handleSaveProfile = async () => {
        if (!validateProfile()) return

        setSaving(true)
        const fullAddress = buildFullAddress()

        try {
            // Update users table
            const { error: userError } = await supabase
                .from('users')
                .update({ full_name: form.fullName })
                .eq('id', user.id)

            if (userError) throw userError

            // Update merchants table
            const { error: merchantError } = await supabase
                .from('merchants')
                .update({
                    shop_name: form.shopName,
                    address_line1: form.addressLine1,
                    area: form.area,
                    city: form.city,
                    state: form.state,
                    pincode: form.pincode,
                    landmark: form.landmark,
                    shop_address: fullAddress,
                    profile_image_url: form.profileImageUrl
                })
                .eq('id', merchantProfile.id)

            if (merchantError) throw merchantError

            // Update session immediately so sidebar and other components sync
            const updatedUser = { ...user, full_name: form.fullName }
            const updatedProfile = {
                ...merchantProfile,
                shop_name: form.shopName,
                shop_address: fullAddress,
                profile_image_url: form.profileImageUrl,
                address_line1: form.addressLine1,
                area: form.area,
                city: form.city,
                state: form.state,
                pincode: form.pincode,
                landmark: form.landmark
            }
            persistSession(updatedUser, 'merchant', updatedProfile)

            showToast('Profile updated successfully')
            setIsEditing(false)
        } catch (error) {
            console.error('Save error:', error)
            showToast('Failed to update profile', 'error')
        } finally {
            setSaving(false)
        }
    }

    const handleImageUpload = async (e) => {
        const file = e.target.files[0]
        if (!file) return

        if (file.size > 2 * 1024 * 1024) {
            showToast('Image must be less than 2MB', 'error')
            return
        }

        try {
            setSaving(true)
            showToast('Uploading image...', 'info')

            const fileExt = file.name.split('.').pop()
            const fileName = `${merchantProfile.id}-${Math.random()}.${fileExt}`
            const filePath = `profiles/${fileName}`

            // Upload to Supabase Storage. Assumes bucket 'merchant-profiles' exists
            let { error: uploadError } = await supabase.storage
                .from('merchant-profiles')
                .upload(filePath, file)

            if (uploadError) {
                // If bucket doesn't exist, we fallback to just trying to show validation failed visually
                throw uploadError
            }

            const { data } = supabase.storage
                .from('merchant-profiles')
                .getPublicUrl(filePath)

            setForm(f => ({ ...f, profileImageUrl: data.publicUrl }))

            // Auto-save if not editing
            if (!isEditing) {
                await supabase.from('merchants').update({ profile_image_url: data.publicUrl }).eq('id', merchantProfile.id)
                // Sync session so sidebar updates immediately
                persistSession(user, 'merchant', { ...merchantProfile, profile_image_url: data.publicUrl })
            }
            showToast('Image uploaded successfully')

        } catch (err) {
            console.error("Upload Error", err)
            showToast('Failed to upload image', 'error')
        } finally {
            setSaving(false)
        }
    }

    // --- PIN Change Logic ---
    const handlePinNext = async () => {
        setPinErrors('')
        if (pinStep === 0) {
            if (pinData.currentPin.length < 5) {
                setPinErrors('Enter 5-digit PIN')
                return
            }

            // Verify current PIN on frontend using bcrypt
            // Note: user.pin_hash is available in the session since we select * from users during login
            try {
                const pinMatch = await bcrypt.compare(pinData.currentPin, user.pin_hash)
                if (!pinMatch) {
                    setPinErrors('Incorrect current PIN')
                    setPinData(p => ({ ...p, currentPin: '' }))
                    return
                }
                setPinStep(1)
            } catch (err) {
                console.error("PIN Verification Error:", err)
                setPinErrors('Verification failed. Try again.')
            }
        } else if (pinStep === 1) {
            if (pinData.newPin.length < 5) {
                setPinErrors('Enter new 5-digit PIN')
                return
            }
            if (pinData.newPin === pinData.currentPin) {
                setPinErrors('New PIN must be different')
                return
            }
            setPinStep(2)
        } else if (pinStep === 2) {
            if (pinData.confirmPin !== pinData.newPin) {
                setPinErrors('PINs do not match')
                setPinData(p => ({ ...p, confirmPin: '' }))
                return
            }

            // Save new PIN — BUG 1 FIX: hash using bcryptjs so it's compatible with login flow
            setSaving(true)
            try {
                const salt = await bcrypt.genSalt(10)
                const newPinHash = await bcrypt.hash(pinData.newPin, salt)

                const { error } = await supabase.rpc('update_user_pin', {
                    p_user_id: user.id,
                    p_new_pin_hash: newPinHash  // Send the bcrypt hash, not the raw PIN
                })

                if (error) throw error

                showToast('PIN changed successfully')
                setIsChangingPin(false)
                setPinStep(0)
                setPinData({ currentPin: '', newPin: '', confirmPin: '' })
            } catch (err) {
                console.error("PIN Update Error:", err)
                setPinErrors('Failed to update PIN in database')
            } finally {
                setSaving(false)
            }
        }
    }

    if (loading) {
        return (
            <div className="dashboard-layout">
                <MerchantSidebar
                    activeTab="profile"
                    isOpen={isSidebarOpen}
                    onClose={() => setIsSidebarOpen(false)}
                />
                <main className="dashboard-main flex-center">
                    <div className="spinner"></div>
                </main>
            </div>
        )
    }

    return (
        <div className="dashboard-layout">
            <MerchantSidebar
                activeTab="profile"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />
            <main className="dashboard-main">
                <DashboardHeader
                    title="Profile"
                    subtitle="Manage your shop details and security"
                    onMenuClick={() => setIsSidebarOpen(true)}
                />

                <div className="profile-container" style={{ maxWidth: '600px', margin: '0 auto', paddingBottom: '40px' }}>

                    {/* Profile Card */}
                    <div className="auth-card" style={{ width: '100%', margin: '0', padding: '2rem' }}>
                        <div className="profile-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                            <div className="profile-avatar-wrapper" style={{ position: 'relative' }}>
                                <div className="profile-avatar" style={{
                                    width: '80px', height: '80px', borderRadius: '40px',
                                    background: form.profileImageUrl ? `url(${form.profileImageUrl}) center/cover` : 'linear-gradient(135deg, #1e293b, #0f172a)',
                                    border: '2px solid var(--border-color)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: '2rem', fontWeight: 'bold', color: '#fbbf24'
                                }}>
                                    {!form.profileImageUrl && form.shopName.charAt(0).toUpperCase()}
                                </div>
                                <label className="avatar-upload-btn" style={{
                                    position: 'absolute', bottom: '0', right: '0',
                                    background: '#fbbf24', color: '#000', padding: '6px',
                                    borderRadius: '50%', cursor: 'pointer', display: 'flex'
                                }}>
                                    <Camera size={14} />
                                    <input type="file" hidden accept="image/*" onChange={handleImageUpload} disabled={saving} />
                                </label>
                            </div>

                            {!isEditing && (
                                <button className="btn-secondary" style={{ width: 'auto', padding: '0.5rem 1rem', display: 'flex', gap: '8px', alignItems: 'center' }} onClick={() => setIsEditing(true)}>
                                    <Edit3 size={16} /> Edit Profile
                                </button>
                            )}
                        </div>

                        {/* View Mode */}
                        {!isEditing ? (
                            <div className="profile-details" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                <div>
                                    <div className="stat-label">Full Name & Phone</div>
                                    <div style={{ color: '#fff', fontSize: '1.1rem', fontWeight: '600', marginTop: '4px' }}>{form.fullName}</div>
                                    <div style={{ color: 'var(--text-color)', fontSize: '0.9rem' }}>+91 {user?.phone}</div>
                                </div>
                                <div>
                                    <div className="stat-label">Shop Name</div>
                                    <div style={{ color: '#fbbf24', fontSize: '1.1rem', fontWeight: '600', marginTop: '4px' }}>{form.shopName}</div>
                                </div>
                                <div>
                                    <div className="stat-label">Shop Address</div>
                                    <div style={{ color: 'var(--text-color)', fontSize: '0.95rem', lineHeight: '1.5', marginTop: '4px', background: 'var(--card-bg)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--card-bg)' }}>
                                        {merchantProfile?.shop_address || 'Address not complete'}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* Edit Mode Form (Mirrors Signup structure) */
                            <div className="auth-form" style={{ gap: '1rem' }}>
                                <div className="form-group">
                                    <label>Full Name</label>
                                    <input type="text" value={form.fullName} onChange={e => updateField('fullName', e.target.value)} className={`form-input ${errors.fullName ? 'input-error' : ''}`} />
                                    {errors.fullName && <div className="field-error">{errors.fullName}</div>}
                                </div>
                                <div className="form-group">
                                    <label>Shop Name</label>
                                    <input type="text" value={form.shopName} onChange={e => updateField('shopName', e.target.value)} className={`form-input ${errors.shopName ? 'input-error' : ''}`} />
                                </div>

                                <div className="address-section-label" style={{ marginTop: '0.5rem' }}>Shop Address</div>

                                <button type="button" className={`btn-location ${locating ? 'btn-location--loading' : ''}`} onClick={useCurrentLocation} disabled={locating}>
                                    {locating ? <><span className="loc-spinner" /> Detecting...</> : <><MapPin size={14} /> Use current location</>}
                                </button>

                                <div className="form-group">
                                    <label>Address Line 1 <span className="req-star">*</span></label>
                                    <input type="text" value={form.addressLine1} onChange={e => updateField('addressLine1', e.target.value)} className={`form-input ${errors.addressLine1 ? 'input-error' : ''}`} />
                                </div>

                                <div className="form-group">
                                    <label>Area / Locality <span className="req-star">*</span></label>
                                    <input type="text" value={form.area} onChange={e => updateField('area', e.target.value)} className={`form-input ${errors.area ? 'input-error' : ''}`} />
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>City <span className="req-star">*</span></label>
                                        <input type="text" value={form.city} onChange={e => updateField('city', e.target.value)} className={`form-input ${errors.city ? 'input-error' : ''}`} />
                                    </div>
                                    <div className="form-group">
                                        <label>State <span className="req-star">*</span></label>
                                        <input type="text" value={form.state} onChange={e => updateField('state', e.target.value)} className={`form-input ${errors.state ? 'input-error' : ''}`} />
                                    </div>
                                </div>

                                <div className="form-row">
                                    <div className="form-group">
                                        <label>Pincode <span className="req-star">*</span></label>
                                        <input type="text" maxLength={6} value={form.pincode} onChange={e => updateField('pincode', e.target.value.replace(/\D/g, ''))} className={`form-input ${errors.pincode ? 'input-error' : ''}`} />
                                    </div>
                                    <div className="form-group">
                                        <label>Landmark <span className="opt-label">(optional)</span></label>
                                        <input type="text" value={form.landmark} onChange={e => updateField('landmark', e.target.value)} className="form-input" />
                                    </div>
                                </div>

                                <div className="form-group" style={{ opacity: 0.6 }}>
                                    <label>Phone Number (Read-only)</label>
                                    <input type="text" value={user?.phone || ''} readOnly className="form-input" disabled />
                                </div>

                                <div className="btn-row" style={{ marginTop: '1rem' }}>
                                    <button type="button" className="btn-secondary" onClick={() => setIsEditing(false)}>
                                        <X size={16} /> Cancel
                                    </button>
                                    <button type="button" className="btn-primary" onClick={handleSaveProfile} disabled={saving}>
                                        {saving ? <span className="btn-spinner" /> : <><Save size={16} /> Save Changes</>}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Security Sub-section */}
                    <div className="auth-card" style={{ width: '100%', margin: '1.5rem 0 0', padding: '1.5rem 2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ color: '#fff', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Lock size={18} color="var(--text-color)" /> Security Settings
                                </h3>
                                <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '4px' }}>Update your 5-digit security PIN</p>
                            </div>
                            {!isChangingPin && (
                                <button className="btn-secondary" style={{ width: 'auto', padding: '0.5rem 1rem' }} onClick={() => setIsChangingPin(true)}>
                                    Change PIN
                                </button>
                            )}
                        </div>

                        {isChangingPin && (
                            <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--card-bg)', paddingTop: '1.5rem' }}>
                                <div className="auth-header" style={{ marginBottom: '1rem', textAlign: 'center' }}>
                                    <h4 style={{ color: '#fbbf24', fontSize: '1rem' }}>
                                        {pinStep === 0 ? "Enter Current PIN" : pinStep === 1 ? "Enter New PIN" : "Confirm New PIN"}
                                    </h4>
                                </div>

                                <div className="auth-form" style={{ alignItems: 'center' }}>
                                    <PINKeypad
                                        pin={pinStep === 0 ? pinData.currentPin : pinStep === 1 ? pinData.newPin : pinData.confirmPin}
                                        onChange={(p) => {
                                            if (pinStep === 0) setPinData(prev => ({ ...prev, currentPin: p }))
                                            if (pinStep === 1) setPinData(prev => ({ ...prev, newPin: p }))
                                            if (pinStep === 2) setPinData(prev => ({ ...prev, confirmPin: p }))
                                            setPinErrors('')
                                        }}
                                        maxLength={5}
                                    />

                                    {pinErrors && <div className="error-banner" style={{ marginTop: '10px' }}><AlertCircle size={14} /> {pinErrors}</div>}

                                    <div className="btn-row" style={{ width: '100%', marginTop: '1.5rem' }}>
                                        <button className="btn-secondary" onClick={() => {
                                            if (pinStep > 0) setPinStep(pinStep - 1)
                                            else { setIsChangingPin(false); setPinData({ currentPin: '', newPin: '', confirmPin: '' }) }
                                        }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                            <ChevronLeft size={16} /> {pinStep === 0 ? 'Cancel' : 'Back'}
                                        </button>
                                        <button className="btn-primary" onClick={handlePinNext} disabled={saving} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                            {saving ? <span className="btn-spinner" /> : (
                                                <>
                                                    {pinStep === 2 ? 'Update PIN' : 'Next'}
                                                    {pinStep < 2 && <ChevronRight size={16} />}
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                </div>
            </main>

            {/* Simple Toast Overlay */}
            {toast && (
                <div style={{
                    position: 'fixed', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
                    background: toast.type === 'error' ? '#ef4444' : '#10b981',
                    color: '#fff', padding: '12px 24px', borderRadius: '8px',
                    display: 'flex', alignItems: 'center', gap: '8px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.5)', zIndex: 1000,
                    animation: 'slideUp 0.3s ease-out'
                }}>
                    {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
                    {toast.message}
                </div>
            )}
        </div>
    )
}
