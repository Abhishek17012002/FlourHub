import { useEffect, useState, useCallback, useMemo } from 'react'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    LineChart, Line, Legend, Cell, AreaChart, Area
} from 'recharts'
import { Users, UserCheck, IndianRupee, TrendingUp, ShoppingCart, Award, AlertCircle } from 'lucide-react'
import '../../styles/dashboard.css'

const COLORS = ['#3b82f6', '#10b981', '#fbbf24', '#f87171', '#8b5cf6', '#ec4899'];

export default function MerchantAnalytics() {
    const [merchantsPerformance, setMerchantsPerformance] = useState([])
    const [growthData, setGrowthData] = useState([])
    const [loading, setLoading] = useState(true)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const fetchData = useCallback(async () => {
        setLoading(true)
        const [perfRes, growthRes] = await Promise.all([
            supabase.from('view_merchant_performance').select('*').order('total_revenue', { ascending: false }),
            supabase.from('view_merchant_growth').select('*')
        ])

        if (perfRes.data) setMerchantsPerformance(perfRes.data)
        if (growthRes.data) setGrowthData(growthRes.data)
        setLoading(false)
    }, [])

    useEffect(() => {
        fetchData()

        // Real-time subscription for merchants and orders
        const channel = supabase
            .channel('merchant-analytics-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'merchants' }, fetchData)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, fetchData)
            .subscribe()

        return () => supabase.removeChannel(channel)
    }, [fetchData])

    const stats = useMemo(() => {
        if (!merchantsPerformance.length) return {
            totalMerchants: 0,
            activeCount: 0,
            totalRevenue: 0,
            topMerchant: '—',
            avgOrderValue: 0
        }

        const totalRevenue = merchantsPerformance.reduce((acc, curr) => acc + Number(curr.total_revenue), 0)
        const activeCount = merchantsPerformance.filter(m => m.is_active_30d).length
        const totalOrders = merchantsPerformance.reduce((acc, curr) => acc + Number(curr.total_orders), 0)

        return {
            totalMerchants: merchantsPerformance.length,
            activeCount,
            totalRevenue,
            topMerchant: merchantsPerformance[0]?.shop_name || '—',
            avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0
        }
    }, [merchantsPerformance])

    const topMerchantsChart = useMemo(() => {
        return merchantsPerformance.slice(0, 8).map(m => ({
            name: m.shop_name,
            revenue: Number(m.total_revenue)
        }))
    }, [merchantsPerformance])

    const growthChartData = useMemo(() => {
        return growthData.map(g => ({
            month: new Date(g.month).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
            merchants: g.new_merchants
        }))
    }, [growthData])

    const lowActivityMerchants = useMemo(() => {
        return merchantsPerformance.filter(m => m.total_orders === 0 || !m.is_active_30d).slice(0, 5)
    }, [merchantsPerformance])

    if (loading && !merchantsPerformance.length) {
        return (
            <div className="dashboard-layout">
                <AdminSidebar
                    activeTab="merchants-analytics"
                    isOpen={isSidebarOpen}
                    onClose={() => setIsSidebarOpen(false)}
                />
                <main className="dashboard-main">
                    <div className="table-loading"><div className="spinner" /><p>Analysing merchant data...</p></div>
                </main>
            </div>
        )
    }

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="merchants-performance"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />
            <main className="dashboard-main">
                <DashboardHeader
                    title="Merchants Analytics"
                    subtitle="Performance tracking and growth analysis"
                    onMenuClick={() => setIsSidebarOpen(true)}
                />

                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--blue"><Users size={20} /></div>
                        <div>
                            <div className="stat-num">{stats.totalMerchants}</div>
                            <div className="stat-label">Total Merchants</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--green"><UserCheck size={20} /></div>
                        <div>
                            <div className="stat-num">{stats.activeCount}</div>
                            <div className="stat-label">Active (30d)</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--amber"><IndianRupee size={20} /></div>
                        <div>
                            <div className="stat-num">₹{stats.totalRevenue.toLocaleString('en-IN')}</div>
                            <div className="stat-label">Total Revenue</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--purple"><TrendingUp size={20} /></div>
                        <div>
                            <div className="stat-num">₹{Number(stats.avgOrderValue).toFixed(0)}</div>
                            <div className="stat-label">Avg Order Value</div>
                        </div>
                    </div>
                </div>

                <div className="analytics-charts-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '20px', marginBottom: '25px' }}>
                    <div className="table-card" style={{ padding: '20px' }}>
                        <h3 className="card-title">Revenue by Merchant</h3>
                        <div style={{ height: '300px', marginTop: '20px' }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={topMerchantsChart} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" horizontal={false} />
                                    <XAxis type="number" stroke="var(--text-color)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val / 1000}k`} />
                                    <YAxis dataKey="name" type="category" stroke="var(--text-color)" fontSize={11} tickLine={false} axisLine={false} width={100} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: 'var(--nav-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-color)' }}
                                        formatter={(val) => `₹${val.toLocaleString('en-IN')}`}
                                    />
                                    <Bar dataKey="revenue" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    <div className="table-card" style={{ padding: '20px' }}>
                        <h3 className="card-title">Merchant Growth Trend</h3>
                        <div style={{ height: '300px', marginTop: '20px' }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={growthChartData}>
                                    <defs>
                                        <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                                    <XAxis dataKey="month" stroke="var(--text-color)" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis stroke="var(--text-color)" fontSize={12} tickLine={false} axisLine={false} />
                                    <Tooltip contentStyle={{ backgroundColor: 'var(--nav-bg)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-color)' }} />
                                    <Area type="monotone" dataKey="merchants" stroke="#10b981" fillOpacity={1} fill="url(#colorGrowth)" strokeWidth={2} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                <div className="table-card" style={{ marginBottom: '25px' }}>
                    <div className="table-header">
                        <h2>Top Performing Merchants</h2>
                        <div className="stat-icon--amber" style={{ padding: '5px', borderRadius: '5px' }}><Award size={18} /></div>
                    </div>
                    <div className="table-wrapper">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Merchant / Shop</th>
                                    <th>Total Orders</th>
                                    <th>Qty (kg)</th>
                                    <th>Revenue</th>
                                    <th>Avg Order</th>
                                    <th>Status</th>
                                    <th>Performance</th>
                                </tr>
                            </thead>
                            <tbody>
                                {merchantsPerformance.slice(0, 10).map((m) => (
                                    <tr key={m.merchant_id}>
                                        <td>
                                            <div className="merchant-cell">
                                                <div className="merchant-avatar">
                                                    {m.profile_image_url ? (
                                                        <img src={m.profile_image_url} alt="M" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                                                    ) : (
                                                        m.merchant_name?.[0]
                                                    )}
                                                </div>
                                                <div>
                                                    <div className="merchant-name">{m.merchant_name}</div>
                                                    <div className="merchant-owner" style={{ fontSize: '0.75rem' }}>{m.shop_name}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{m.total_orders}</td>
                                        <td>{Number(m.total_quantity_purchased)}kg</td>
                                        <td className="td-amount">₹{Number(m.total_revenue).toLocaleString('en-IN')}</td>
                                        <td className="td-amount">₹{Number(m.avg_order_value).toFixed(0)}</td>
                                        <td>
                                            <span className={`status-badge ${m.is_active_30d ? 'status-active' : 'status-inactive'}`}>
                                                {m.is_active_30d ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`status-badge performance-${m.performance_badge.toLowerCase()}`}>
                                                {m.performance_badge}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {lowActivityMerchants.length > 0 && (
                    <div className="table-card">
                        <div className="table-header">
                            <h2 style={{ color: '#f87171' }}>Low Activity Merchants</h2>
                            <AlertCircle size={18} color="#f87171" />
                        </div>
                        <div className="table-wrapper">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Merchant</th>
                                        <th>Shop</th>
                                        <th>Total Orders</th>
                                        <th>Last Order</th>
                                        <th>Registered On</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {lowActivityMerchants.map((m) => (
                                        <tr key={m.merchant_id}>
                                            <td>{m.merchant_name}</td>
                                            <td>{m.shop_name}</td>
                                            <td>{m.total_orders}</td>
                                            <td className="td-date">{m.last_order_date ? new Date(m.last_order_date).toLocaleDateString('en-IN') : 'Never'}</td>
                                            <td className="td-date">{new Date(m.registration_date).toLocaleDateString('en-IN')}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </main>

            <style>{`
                .performance-elite { background: rgba(16, 185, 129, 0.15); color: #10b981; font-weight: 600; border: 1px solid rgba(16,185,129,0.2); }
                .performance-active { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
                .performance-new { background: rgba(251, 191, 36, 0.1); color: #fbbf24; }
                .performance-inactive { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
                .card-title { font-size: 1rem; color: var(--text-color); font-weight: 600; }
            `}</style>
        </div>
    )
}
