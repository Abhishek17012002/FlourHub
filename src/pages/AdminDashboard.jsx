import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabaseClient'
import AdminSidebar from '../components/AdminSidebar'
import DashboardHeader from '../components/DashboardHeader'
import '../styles/dashboard.css'
import '../styles/products.css'

export default function AdminDashboard() {
    const { user } = useAuth()
    const [merchants, setMerchants] = useState([])
    const [loadingData, setLoadingData] = useState(true)
    const [newMerchant, setNewMerchant] = useState(null)
    const [liveCount, setLiveCount] = useState(0)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    // Fetch all merchants initially
    const fetchMerchants = useCallback(async () => {
        setLoadingData(true)
        const { data, error } = await supabase
            .from('merchants')
            .select(`
        id,
        shop_name,
        shop_address,
        profile_image_url,
        is_active,
        created_at,
        users (
          full_name,
          phone,
          created_at
        )
      `)
            .order('created_at', { ascending: false })

        if (!error && data) {
            setMerchants(data)
        }
        setLoadingData(false)
    }, [])

    useEffect(() => {
        fetchMerchants()
    }, [fetchMerchants])

    // Realtime subscription
    useEffect(() => {
        const channel = supabase
            .channel('admin-dashboard-realtime')
            .on(
                'postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'merchants' },
                async (payload) => {
                    // Fetch full merchant with user info
                    const { data } = await supabase
                        .from('merchants')
                        .select(`
              id,
              shop_name,
              shop_address,
              profile_image_url,
              is_active,
              created_at,
              users (
                full_name,
                phone,
                created_at
              )
            `)
                        .eq('id', payload.new.id)
                        .single()

                    if (data) {
                        setMerchants(prev => [data, ...prev])
                        setNewMerchant(data)
                        setLiveCount(c => c + 1)
                        // Clear the "new" highlight after 5 seconds
                        setTimeout(() => setNewMerchant(null), 5000)
                    }
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [])



    const formatDate = (iso) => {
        if (!iso) return '—'
        return new Date(iso).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
        })
    }

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="dashboard"
                liveCount={liveCount}
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />
            {/* Main Content */}
            <main className="dashboard-main">
                <DashboardHeader
                    title="Admin Dashboard"
                    subtitle="Real-time merchant management"
                    onMenuClick={() => setIsSidebarOpen(true)}
                    showLive
                />

                {/* Stats Row */}
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--blue">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
                            </svg>
                        </div>
                        <div>
                            <div className="stat-num">{merchants.length}</div>
                            <div className="stat-label">Total Merchants</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--green">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                            </svg>
                        </div>
                        <div>
                            <div className="stat-num">{merchants.filter(m => m.is_active).length}</div>
                            <div className="stat-label">Active</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--amber">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                            </svg>
                        </div>
                        <div>
                            <div className="stat-num">{liveCount}</div>
                            <div className="stat-label">New Today</div>
                        </div>
                    </div>
                </div>

                {/* New Merchant Toast */}
                {newMerchant && (
                    <div className="new-merchant-toast">
                        <div className="toast-icon">🎉</div>
                        <div>
                            <strong>New Merchant Registered!</strong>
                            <p>{newMerchant.users?.full_name} just joined — {newMerchant.shop_name}</p>
                        </div>
                        <button className="toast-close" onClick={() => setNewMerchant(null)}>×</button>
                    </div>
                )}

                {/* Merchants Table */}
                <div className="table-card">
                    <div className="table-header">
                        <h2>Merchant Registrations</h2>
                        <span className="realtime-badge">⚡ Real-time</span>
                    </div>

                    {loadingData ? (
                        <div className="table-loading">
                            <div className="spinner" />
                            <p>Loading merchant data...</p>
                        </div>
                    ) : merchants.length === 0 ? (
                        <div className="table-empty">
                            <div className="empty-icon">🏪</div>
                            <p>No merchants registered yet.</p>
                            <small>New registrations will appear here in real-time.</small>
                        </div>
                    ) : (
                        <div className="table-wrapper">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Merchant</th>
                                        <th>Shop</th>
                                        <th>Address</th>
                                        <th>Phone</th>
                                        <th>Status</th>
                                        <th>Registered</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {merchants.map((m, i) => (
                                        <tr
                                            key={m.id}
                                            className={newMerchant?.id === m.id ? 'row-new' : ''}
                                        >
                                            <td className="td-num">{i + 1}</td>
                                            <td>
                                                <div className="merchant-cell">
                                                    <div className="merchant-avatar">
                                                        {m.profile_image_url ? (
                                                            <img src={m.profile_image_url} alt="A" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                                                        ) : (
                                                            m.users?.full_name?.[0]?.toUpperCase() || '?'
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="merchant-name">{m.users?.full_name || '—'}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="td-shop">{m.shop_name}</td>
                                            <td className="td-address">{m.shop_address}</td>
                                            <td className="td-phone">{m.users?.phone || '—'}</td>
                                            <td>
                                                <span className={`status-badge ${m.is_active ? 'status-active' : 'status-inactive'}`}>
                                                    {m.is_active ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="td-date">{formatDate(m.created_at)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </main>
        </div>
    )
}
