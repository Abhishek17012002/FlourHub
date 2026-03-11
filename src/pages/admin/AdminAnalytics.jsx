import { useEffect, useState, useCallback, useMemo } from 'react'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts'
import {
    IndianRupee, ShoppingCart, Package, TrendingUp, TrendingDown,
    BarChart2, Award, AlertTriangle, RefreshCw
} from 'lucide-react'
import '../../styles/dashboard.css'

// Brand palette
const CAT_COLORS = {
    Product: '#fbbf24',
    Grocery: '#10b981',
}
const PERF_COLORS = {
    High: { bg: 'rgba(16,185,129,0.12)', color: '#10b981', border: 'rgba(16,185,129,0.25)' },
    Medium: { bg: 'rgba(251,191,36,0.12)', color: '#fbbf24', border: 'rgba(251,191,36,0.25)' },
    Low: { bg: 'rgba(239,68,68,0.12)', color: '#ef4444', border: 'rgba(239,68,68,0.25)' },
}
const CAT_CHART_COLORS = ['#fbbf24', '#10b981']

// ── Custom tooltip shared style ────────────────────────────────────────────────
const tooltipStyle = {
    contentStyle: {
        background: 'var(--nav-bg)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        fontSize: '12px',
        color: 'var(--text-color)',
        padding: '10px 14px',
    },
    itemStyle: { fontSize: '12px' },
    labelStyle: { color: 'var(--text-color)', marginBottom: '4px' },
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmtINR = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })

// ── Sub-components ─────────────────────────────────────────────────────────────
function KpiCard({ icon, label, value, accent, sub }) {
    return (
        <div className="stat-card" style={{ transition: 'transform 0.2s, border-color 0.2s' }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
            <div className={`stat-icon stat-icon--${accent}`}>{icon}</div>
            <div>
                <div className="stat-num" style={{ fontSize: typeof value === 'string' && value.length > 12 ? '1rem' : undefined }}>
                    {value}
                </div>
                <div className="stat-label">{label}</div>
                {sub && <div style={{ fontSize: '0.72rem', color: 'var(--text-color)', marginTop: '2px' }}>{sub}</div>}
            </div>
        </div>
    )
}

function SectionCard({ title, icon, children, headerRight, accent }) {
    return (
        <div className="table-card" style={{ marginBottom: 20 }}>
            <div className="table-header">
                <h2 style={{ color: accent || 'var(--text-color)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    {icon} {title}
                </h2>
                {headerRight}
            </div>
            {children}
        </div>
    )
}

function PerfBadge({ badge }) {
    const s = PERF_COLORS[badge] || PERF_COLORS.Low
    return (
        <span style={{
            background: s.bg, color: s.color, border: `1px solid ${s.border}`,
            padding: '2px 10px', borderRadius: 999, fontSize: '0.7rem', fontWeight: 700,
        }}>
            {badge}
        </span>
    )
}

function CategoryBadge({ cat }) {
    const color = CAT_COLORS[cat] || 'var(--text-color)'
    return (
        <span style={{
            background: `${color}18`, color, border: `1px solid ${color}30`,
            padding: '2px 9px', borderRadius: 999, fontSize: '0.68rem', fontWeight: 700,
        }}>
            {cat}
        </span>
    )
}

function EmptyState({ text }) {
    return (
        <div className="table-empty" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-color)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📊</div>
            <p style={{ fontSize: '0.88rem' }}>{text}</p>
            <p style={{ fontSize: '0.78rem', marginTop: '0.35rem', color: 'var(--text-color)' }}>
                Analytics will populate when orders are accepted.
            </p>
        </div>
    )
}

// ── Custom label for Pie ───────────────────────────────────────────────────────
const renderPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, name }) => {
    if (percent < 0.04) return null
    const RADIAN = Math.PI / 180
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5
    const x = cx + radius * Math.cos(-midAngle * RADIAN)
    const y = cy + radius * Math.sin(-midAngle * RADIAN)
    return (
        <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central"
            fontSize={11} fontWeight={700}>
            {`${(percent * 100).toFixed(0)}%`}
        </text>
    )
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function AdminAnalytics() {
    const [kpi, setKpi] = useState({ revenue: 0, orders: 0, items: 0, aov: 0 })
    const [dailySales, setDailySales] = useState([])
    const [catRevenue, setCatRevenue] = useState([])
    const [performance, setPerformance] = useState([])
    const [loading, setLoading] = useState(true)
    const [lastRefreshed, setLastRefreshed] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    // ── Fetch all analytics ────────────────────────────────────────────────────
    const fetchAll = useCallback(async () => {
        // BUG 9 FIX: Set loading true so spinner shows; hasData check keeps charts visible during re-fetch
        setLoading(true)

        const [dailyRes, catRes, perfRes] = await Promise.all([
            supabase
                .from('view_daily_sales_unified')
                .select('*')
                .order('sale_date', { ascending: true }),
            supabase
                .from('view_category_revenue')
                .select('*'),
            supabase
                .from('view_unified_performance')
                .select('*')
                .order('total_revenue', { ascending: false }),
        ])

        if (dailyRes.data) setDailySales(dailyRes.data)
        if (catRes.data) setCatRevenue(catRes.data)
        if (perfRes.data) setPerformance(perfRes.data)

        // Derive KPIs from category revenue
        if (catRes.data) {
            const totalRevenue = catRes.data.reduce((s, r) => s + Number(r.total_revenue), 0)
            const totalOrders = catRes.data.reduce((s, r) => s + Number(r.total_orders), 0)
            const totalItems = catRes.data.reduce((s, r) => s + Number(r.total_items_sold), 0)
            setKpi({
                revenue: totalRevenue,
                orders: totalOrders,
                items: totalItems,
                aov: totalOrders > 0 ? totalRevenue / totalOrders : 0,
            })
        }

        setLastRefreshed(new Date())
        setLoading(false)
    }, [])

    // ── Real-time subscription ─────────────────────────────────────────────────
    useEffect(() => {
        fetchAll()

        const channel = supabase
            .channel('perf-analytics-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, fetchAll)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, fetchAll)
            .subscribe()

        return () => supabase.removeChannel(channel)
    }, [fetchAll])

    // ── Derived data ───────────────────────────────────────────────────────────
    const dailyChartData = useMemo(() =>
        dailySales.slice(-30).map(d => ({
            date: fmtDate(d.sale_date),
            revenue: Number(d.total_revenue),
            orders: Number(d.order_count),
        }))
        , [dailySales])

    const catChartData = useMemo(() =>
        catRevenue.map(c => ({
            name: c.category,
            revenue: Number(c.total_revenue),
            orders: Number(c.total_orders),
        }))
        , [catRevenue])

    const topItems = useMemo(() => performance.slice(0, 10), [performance])
    const lowItems = useMemo(() =>
        [...performance].sort((a, b) => Number(a.total_revenue) - Number(b.total_revenue)).slice(0, 10)
        , [performance])

    const hasData = performance.length > 0

    // ── Loading state ──────────────────────────────────────────────────────────
    if (loading && !hasData) {
        return (
            <div className="dashboard-layout">
                <AdminSidebar
                    activeTab="performance"
                    isOpen={isSidebarOpen}
                    onClose={() => setIsSidebarOpen(false)}
                />
                <main className="dashboard-main">
                    <div className="table-loading">
                        <div className="spinner" />
                        <p>Loading performance analytics…</p>
                    </div>
                </main>
            </div>
        )
    }

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="performance"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />
            <main className="dashboard-main">

                {/* ── Top bar ── */}
                <DashboardHeader
                    title="Performance Analytics"
                    subtitle="Unified revenue insights across Products & Groceries · Accepted · Confirmed · Delivered orders"
                    onMenuClick={() => setIsSidebarOpen(true)}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="live-indicator">
                            <span className="live-dot" />
                            LIVE
                        </div>
                        <button
                            onClick={fetchAll}
                            title="Refresh"
                            style={{
                                background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-color)',
                                borderRadius: 10, padding: '6px 10px', cursor: 'pointer', color: 'var(--text-color)',
                                display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', fontWeight: 500,
                            }}
                        >
                            <RefreshCw size={14} />
                            {lastRefreshed ? fmtDate(lastRefreshed) : ''}
                        </button>
                    </div>
                </DashboardHeader>

                {/* ── KPI cards ── */}
                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                    <KpiCard
                        icon={<IndianRupee size={20} />}
                        label="Total Revenue"
                        value={fmtINR(kpi.revenue)}
                        accent="green"
                    />
                    <KpiCard
                        icon={<ShoppingCart size={20} />}
                        label="Total Orders"
                        value={kpi.orders.toLocaleString('en-IN')}
                        accent="blue"
                        sub="Accepted orders"
                    />
                    <KpiCard
                        icon={<Package size={20} />}
                        label="Items Sold"
                        value={Number(kpi.items).toFixed(1) + ' kg'}
                        accent="amber"
                    />
                    <KpiCard
                        icon={<TrendingUp size={20} />}
                        label="Avg Order Value"
                        value={fmtINR(kpi.aov)}
                        accent="blue"
                    />
                </div>

                {/* ── Charts row ── */}
                <div className="analytics-charts-grid-2col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 20, marginBottom: 20 }}>

                    {/* Daily Sales AreaChart */}
                    <div className="table-card" style={{ padding: 20 }}>
                        <div style={{ marginBottom: 16 }}>
                            <h3 style={{ color: 'var(--text-color)', fontWeight: 700, fontSize: '0.95rem', marginBottom: 2 }}>
                                Daily Sales Trend
                            </h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-color)' }}>Last 30 days — combined Products &amp; Groceries</p>
                        </div>

                        {dailyChartData.length === 0 ? (
                            <EmptyState text="No sales data available yet" />
                        ) : (
                            <div style={{ height: 260 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={dailyChartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="areaRevenue" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.25} />
                                                <stop offset="95%" stopColor="#fbbf24" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                                        <XAxis
                                            dataKey="date" stroke="var(--text-color)" fontSize={11}
                                            tickLine={false} axisLine={false}
                                            interval="preserveStartEnd"
                                        />
                                        <YAxis
                                            stroke="var(--text-color)" fontSize={11} tickLine={false} axisLine={false}
                                            tickFormatter={v => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                                            width={52}
                                        />
                                        <Tooltip
                                            {...tooltipStyle}
                                            formatter={(val, name) => [
                                                name === 'revenue' ? fmtINR(val) : val,
                                                name === 'revenue' ? 'Revenue' : 'Orders',
                                            ]}
                                        />
                                        <Legend wrapperStyle={{ fontSize: '0.75rem', paddingTop: '10px' }} />
                                        <Area
                                            type="monotone" dataKey="revenue" name="Revenue"
                                            stroke="#fbbf24" strokeWidth={2}
                                            fill="url(#areaRevenue)" dot={false} activeDot={{ r: 5, fill: '#fbbf24' }}
                                        />
                                        <Area
                                            type="monotone" dataKey="orders" name="Orders"
                                            stroke="#10b981" strokeWidth={1.5}
                                            fill="none" dot={false} strokeDasharray="4 3"
                                            activeDot={{ r: 4, fill: '#10b981' }}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>

                    {/* Category Revenue Pie */}
                    <div className="table-card" style={{ padding: 20 }}>
                        <div style={{ marginBottom: 16 }}>
                            <h3 style={{ color: 'var(--text-color)', fontWeight: 700, fontSize: '0.95rem', marginBottom: 2 }}>
                                Category Revenue
                            </h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-color)' }}>Products vs Groceries share</p>
                        </div>

                        {catChartData.length === 0 ? (
                            <EmptyState text="No category data yet" />
                        ) : (
                            <>
                                <div style={{ height: 200 }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={catChartData}
                                                cx="50%" cy="50%"
                                                innerRadius={55} outerRadius={85}
                                                paddingAngle={4}
                                                dataKey="revenue"
                                                labelLine={false}
                                                label={renderPieLabel}
                                            >
                                                {catChartData.map((entry, i) => (
                                                    <Cell key={i} fill={CAT_CHART_COLORS[i % CAT_CHART_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                {...tooltipStyle}
                                                formatter={(val) => [fmtINR(val), 'Revenue']}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                {/* Legend below pie */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                                    {catChartData.map((c, i) => (
                                        <div key={c.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <span style={{ width: 10, height: 10, borderRadius: 3, background: CAT_CHART_COLORS[i], display: 'inline-block' }} />
                                                <span style={{ color: 'var(--text-color)' }}>{c.name}</span>
                                            </div>
                                            <div style={{ display: 'flex', gap: 16 }}>
                                                <span style={{ color: 'var(--text-color)', fontWeight: 600 }}>{fmtINR(c.revenue)}</span>
                                                <span style={{ color: 'var(--text-color)' }}>{c.orders} ord</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* ── Category bar chart comparison ── */}
                {catChartData.length > 0 && (
                    <div className="table-card" style={{ marginBottom: 20, padding: 20 }}>
                        <div style={{ marginBottom: 16 }}>
                            <h3 style={{ color: 'var(--text-color)', fontWeight: 700, fontSize: '0.95rem', marginBottom: 2 }}>
                                Category Comparison
                            </h3>
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-color)' }}>Revenue &amp; order count by category</p>
                        </div>
                        <div style={{ height: 160 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={catChartData} layout="vertical" margin={{ left: 20, right: 20 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                                    <XAxis type="number" stroke="var(--text-color)" fontSize={11} tickLine={false} axisLine={false}
                                        tickFormatter={v => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                                    <YAxis dataKey="name" type="category" stroke="var(--text-color)" fontSize={12} tickLine={false} axisLine={false} width={70} />
                                    <Tooltip
                                        {...tooltipStyle}
                                        formatter={(val) => [fmtINR(val), 'Revenue']}
                                    />
                                    <Bar dataKey="revenue" name="Revenue" barSize={28} radius={[0, 6, 6, 0]}>
                                        {catChartData.map((entry, i) => (
                                            <Cell key={i} fill={CAT_CHART_COLORS[i % CAT_CHART_COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}

                {/* ── Top Performing Items ── */}
                <SectionCard
                    title="Top Performing Items"
                    icon={<Award size={16} color="#fbbf24" />}
                    headerRight={
                        <span className="realtime-badge">Top 10</span>
                    }
                >
                    {topItems.length === 0 ? (
                        <EmptyState text="No performance data yet" />
                    ) : (
                        <div className="table-wrapper">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Item</th>
                                        <th>Category</th>
                                        <th>Orders</th>
                                        <th>Qty Sold</th>
                                        <th>Revenue</th>
                                        <th>Profit</th>
                                        <th>Last Sale</th>
                                        <th>Performance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {topItems.map((item, idx) => (
                                        <tr key={`${item.item_id}-${idx}`}>
                                            <td className="td-num" style={{ width: 36 }}>
                                                {idx === 0
                                                    ? <span style={{ fontSize: '1rem' }}>🥇</span>
                                                    : idx === 1
                                                        ? <span style={{ fontSize: '1rem' }}>🥈</span>
                                                        : idx === 2
                                                            ? <span style={{ fontSize: '1rem' }}>🥉</span>
                                                            : `#${idx + 1}`
                                                }
                                            </td>
                                            <td>
                                                <span className="merchant-name">{item.item_name}</span>
                                            </td>
                                            <td><CategoryBadge cat={item.category} /></td>
                                            <td style={{ color: 'var(--text-color)' }}>{item.total_orders}</td>
                                            <td style={{ color: 'var(--text-color)' }}>{Number(item.total_quantity_sold).toFixed(2)} kg</td>
                                            <td className="td-amount" style={{ color: '#fbbf24', fontWeight: 600 }}>
                                                {fmtINR(item.total_revenue)}
                                            </td>
                                            <td className="td-amount" style={{ color: '#10b981' }}>
                                                +{fmtINR(item.total_profit)}
                                            </td>
                                            <td className="td-date">
                                                {item.last_ordered_at ? fmtDate(item.last_ordered_at) : '—'}
                                            </td>
                                            <td><PerfBadge badge={item.performance_badge} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </SectionCard>

                {/* ── Low Performing Items ── */}
                {lowItems.length > 0 && (
                    <SectionCard
                        title="Low Performing Items"
                        icon={<AlertTriangle size={16} color="#ef4444" />}
                        accent="#ef4444"
                        headerRight={
                            <span style={{
                                fontSize: '0.72rem', fontWeight: 600, color: '#ef4444',
                                background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
                                padding: '3px 10px', borderRadius: 999,
                            }}>
                                Needs Attention
                            </span>
                        }
                    >
                        <div className="table-wrapper">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Item</th>
                                        <th>Category</th>
                                        <th>Orders</th>
                                        <th>Qty Sold</th>
                                        <th>Revenue</th>
                                        <th>Profit</th>
                                        <th>Last Sale</th>
                                        <th>Performance</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {lowItems.map((item, idx) => (
                                        <tr key={`low-${item.item_id}-${idx}`}>
                                            <td>
                                                <span className="merchant-name">{item.item_name}</span>
                                            </td>
                                            <td><CategoryBadge cat={item.category} /></td>
                                            <td style={{ color: 'var(--text-color)' }}>{item.total_orders}</td>
                                            <td style={{ color: 'var(--text-color)' }}>{Number(item.total_quantity_sold).toFixed(2)} kg</td>
                                            <td className="td-amount" style={{ color: 'var(--text-color)' }}>
                                                {fmtINR(item.total_revenue)}
                                            </td>
                                            <td className="td-amount" style={{ color: Number(item.total_profit) >= 0 ? '#10b981' : '#ef4444' }}>
                                                {Number(item.total_profit) >= 0 ? '+' : ''}{fmtINR(item.total_profit)}
                                            </td>
                                            <td className="td-date">
                                                {item.last_ordered_at ? fmtDate(item.last_ordered_at) : '—'}
                                            </td>
                                            <td><PerfBadge badge={item.performance_badge} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </SectionCard>
                )}

            </main>

            {/* ── Scoped responsive styles ── */}
            <style>{`
                /* 4-col KPI grid → 2 on tablet */
                @media (max-width: 1100px) {
                    .stats-grid { grid-template-columns: repeat(2, 1fr) !important; }
                }
                @media (max-width: 640px) {
                    .stats-grid { grid-template-columns: 1fr 1fr !important; }
                }

                /* charts 2-col → 1 on tablet */
                @media (max-width: 900px) {
                    .analytics-charts-grid-2col {
                        grid-template-columns: 1fr !important;
                    }
                }

                /* table overflow on small screens */
                .table-wrapper { overflow-x: auto; }

                /* stat-icon --purple */
                .stat-icon--purple {
                    background: rgba(139,92,246,0.1);
                    color: #a78bfa;
                }

                /* td-amount alignment */
                .td-amount { white-space: nowrap; }

                /* card-title (legacy compat) */
                .card-title { font-size: 1rem; color: var(--text-color); font-weight: 700; }
            `}</style>
        </div>
    )
}
