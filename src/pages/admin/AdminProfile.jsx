import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import { logAdminAction } from '../../lib/activityLogger'
import bcrypt from 'bcryptjs'

export default function AdminProfile() {
    const { user, persistSession } = useAuth()
    const [activeTab, setActiveTab] = useState('general')
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)
    const [success, setSuccess] = useState(null)

    // Form States
    const [formData, setFormData] = useState({
        full_name: '',
        email: '',
        phone: '',
        username: ''
    })

    const [passwords, setPasswords] = useState({
        current: '',
        new: '',
        confirm: ''
    })

    const [activities, setActivities] = useState([])
    const [uploading, setUploading] = useState(false)

    // Load initial data
    useEffect(() => {
        if (user) {
            // Check if ID is string "admin" (stale session from before DB-backed auth)
            if (user.role === 'admin' && (user.id === 'admin' || isNaN(Number(user.id)))) {
                setError('⚠️ SESSION EXPIRED: A security update was applied. Please Sign Out and Sign In again to continue.')
            }

            setFormData({
                full_name: user.full_name || '',
                email: user.email || '',
                phone: user.phone || '',
                username: user.username || 'Admin'
            })
        }
    }, [user])

    const fetchActivities = useCallback(async () => {
        const { data, error } = await supabase
            .from('admin_activity_log')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(20)

        if (!error) setActivities(data)
    }, [])

    useEffect(() => {
        if (activeTab === 'activity') {
            fetchActivities()
        }
    }, [activeTab, fetchActivities])

    const handleUpdateProfile = async (e) => {
        e.preventDefault()
        if (!user?.id || isNaN(Number(user.id))) {
            setError('Account verification failed. Please re-login.')
            return
        }

        setLoading(true)
        setError(null)
        setSuccess(null)

        const { error: updateErr } = await supabase
            .from('admin_profile')
            .update({
                full_name: formData.full_name,
                email: formData.email,
                phone: formData.phone,
                updated_at: new Date()
            })
            .eq('id', user.id)

        if (updateErr) {
            setError(updateErr.message)
        } else {
            await logAdminAction('Update Profile', 'Changed personal information')
            setSuccess('Profile updated successfully!')
            // Update local context
            const updatedUser = { ...user, ...formData }
            persistSession(updatedUser, 'admin', updatedUser)
        }
        setLoading(false)
    }

    const handleChangePassword = async (e) => {
        e.preventDefault()
        if (!user?.id || isNaN(Number(user.id))) {
            setError('Account verification failed. Please re-login.')
            return
        }

        if (passwords.new !== passwords.confirm) {
            return setError('New passwords do not match')
        }
        if (passwords.new.length < 6) {
            return setError('Password must be at least 6 characters')
        }

        setLoading(true)
        setError(null)
        setSuccess(null)

        try {
            // 1. Fetch current hash
            const { data: pwdData, error: pwdErr } = await supabase
                .from('admin_password')
                .select('password_hash')
                .eq('id', user.id)
                .single()

            if (pwdErr || !pwdData) throw new Error('Could not verify current password')

            // 2. Verify current password
            const isMatch = await bcrypt.compare(passwords.current, pwdData.password_hash)
            if (!isMatch) throw new Error('Incorrect current password')

            // 3. Hash new password
            const salt = await bcrypt.genSalt(10)
            const newHash = await bcrypt.hash(passwords.new, salt)

            // 4. Update
            const { error: upErr } = await supabase
                .from('admin_password')
                .update({
                    password_hash: newHash,
                    updated_at: new Date()
                })
                .eq('id', user.id)

            if (upErr) throw upErr

            await logAdminAction('Change Password', 'Admin updated their security credentials')
            setSuccess('Password changed successfully!')
            setPasswords({ current: '', new: '', confirm: '' })
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return

        if (!user?.id || isNaN(Number(user.id))) {
            setError('Account verification failed. Please re-login.')
            return
        }

        if (file.size > 2 * 1024 * 1024) {
            setError('Image must be less than 2MB')
            return
        }

        setUploading(true)
        setError(null)
        setSuccess(null)

        try {
            console.log('Attempting upload for user:', user.id)
            const fileExt = file.name.split('.').pop()
            const fileName = `admin/profile-${user.id}-${Date.now()}.${fileExt}`

            const { error: uploadError } = await supabase.storage
                .from('merchant-profiles')
                .upload(fileName, file)

            if (uploadError) {
                console.error('Storage Upload Error:', uploadError)
                throw new Error(`Upload failed: ${uploadError.message}. Ensure the "merchant-profiles" bucket exists in Supabase and is set to Public.`)
            }

            const { data: { publicUrl } } = supabase.storage
                .from('merchant-profiles')
                .getPublicUrl(fileName)

            const { error: updateErr } = await supabase
                .from('admin_profile')
                .update({ profile_image_url: publicUrl })
                .eq('id', user.id)

            if (updateErr) throw updateErr

            const updatedUser = { ...user, profile_image_url: publicUrl }
            persistSession(updatedUser, 'admin', updatedUser)
            setSuccess('Profile image updated!')
            await logAdminAction('Update Avatar', 'Changed profile picture')
        } catch (err) {
            setError(err.message)
        } finally {
            setUploading(false)
        }
    }

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleString('en-IN', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
        })
    }

    return (
        <div className="dashboard-layout">
            <AdminSidebar activeTab="profile" isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Account Settings"
                    subtitle="Manage your administrative profile and security"
                    onMenuClick={() => setIsSidebarOpen(true)}
                />

                <div className="profile-container">
                    <div className="profile-grid">
                        {/* Sidebar */}
                        <div className="profile-side-card">
                            <div className="profile-avatar-wrapper">
                                {user?.profile_image_url ? (
                                    <img src={user.profile_image_url} alt="Avatar" className="profile-avatar-large" />
                                ) : (
                                    <div className="profile-avatar-large">{user?.full_name?.[0] || 'A'}</div>
                                )}
                                <label className="avatar-edit-btn">
                                    <input type="file" hidden accept="image/*" onChange={handleImageUpload} disabled={uploading} />
                                    {uploading ? '...' : (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                            <circle cx="12" cy="13" r="4" />
                                        </svg>
                                    )}
                                </label>
                            </div>
                            <h2 className="profile-name">{formData.full_name || 'Administrator'}</h2>
                            <span className="profile-role-badge">Super Admin</span>
                        </div>

                        {/* Content */}
                        <div className="profile-content">
                            <div className="profile-tabs">
                                <button className={`tab-btn ${activeTab === 'general' ? 'tab-btn--active' : ''}`} onClick={() => setActiveTab('general')}>General</button>
                                <button className={`tab-btn ${activeTab === 'security' ? 'tab-btn--active' : ''}`} onClick={() => setActiveTab('security')}>Security</button>
                                <button className={`tab-btn ${activeTab === 'activity' ? 'tab-btn--active' : ''}`} onClick={() => setActiveTab('activity')}>Activity Log</button>
                            </div>

                            {activeTab === 'general' && (
                                <div className="glass-card">
                                    <form onSubmit={handleUpdateProfile}>
                                        <div className="form-grid">
                                            <div className="form-group">
                                                <label>Username (Read-only)</label>
                                                <input type="text" className="form-control" value={formData.username} disabled />
                                            </div>
                                            <div className="form-group">
                                                <label>Full Name</label>
                                                <input
                                                    type="text"
                                                    className="form-control"
                                                    value={formData.full_name}
                                                    onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label>Email Address</label>
                                                <input
                                                    type="email"
                                                    className="form-control"
                                                    value={formData.email}
                                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label>Phone Number</label>
                                                <input
                                                    type="tel"
                                                    className="form-control"
                                                    value={formData.phone}
                                                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                        {error && <p style={{ color: '#f87171', fontSize: '0.85rem', marginTop: '1rem' }}>{error}</p>}
                                        {success && <p style={{ color: '#4ade80', fontSize: '0.85rem', marginTop: '1rem' }}>{success}</p>}
                                        <button type="submit" className="save-btn" disabled={loading}>
                                            {loading ? 'Saving...' : 'Update Profile'}
                                        </button>
                                    </form>
                                </div>
                            )}

                            {activeTab === 'security' && (
                                <div className="glass-card">
                                    <form onSubmit={handleChangePassword}>
                                        <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                            <label>Current Password</label>
                                            <input
                                                type="password"
                                                className="form-control"
                                                value={passwords.current}
                                                onChange={e => setPasswords({ ...passwords, current: e.target.value })}
                                                required
                                            />
                                        </div>
                                        <div className="form-grid">
                                            <div className="form-group">
                                                <label>New Password</label>
                                                <input
                                                    type="password"
                                                    className="form-control"
                                                    value={passwords.new}
                                                    onChange={e => setPasswords({ ...passwords, new: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label>Confirm New Password</label>
                                                <input
                                                    type="password"
                                                    className="form-control"
                                                    value={passwords.confirm}
                                                    onChange={e => setPasswords({ ...passwords, confirm: e.target.value })}
                                                    required
                                                />
                                            </div>
                                        </div>
                                        {error && <p style={{ color: '#f87171', fontSize: '0.85rem', marginTop: '1rem' }}>{error}</p>}
                                        {success && <p style={{ color: '#4ade80', fontSize: '0.85rem', marginTop: '1rem' }}>{success}</p>}
                                        <button type="submit" className="save-btn" disabled={loading}>
                                            {loading ? 'Verifying...' : 'Change Password'}
                                        </button>
                                    </form>

                                    <div style={{ marginTop: '2.5rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.5rem' }}>
                                        <h3 style={{ fontSize: '0.9rem', color: 'var(--text-color)', marginBottom: '1rem' }}>Security Monitoring</h3>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: 'var(--border-color)', borderRadius: '12px' }}>
                                            <div>
                                                <div style={{ fontSize: '0.85rem', color: 'var(--text-color)', fontWeight: '600' }}>Active Sessions</div>
                                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Current session: Chrome on Windows</div>
                                            </div>
                                            <span style={{ fontSize: '0.72rem', color: '#fbbf24', background: 'rgba(251,191,36,0.1)', padding: '0.2rem 0.6rem', borderRadius: '99px', height: 'fit-content' }}>Active Now</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'activity' && (
                                <div className="glass-card">
                                    <div className="activity-list">
                                        {activities.length > 0 ? activities.map(item => (
                                            <div key={item.id} className="activity-item">
                                                <div className="activity-icon-box">
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                        <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                                                    </svg>
                                                </div>
                                                <div className="activity-info">
                                                    <div className="activity-action">{item.action}</div>
                                                    <div className="activity-details">{item.details}</div>
                                                </div>
                                                <div className="activity-time">{formatDate(item.created_at)}</div>
                                            </div>
                                        )) : (
                                            <div className="activity-empty">
                                                <p>No recent activities found.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    )
}
