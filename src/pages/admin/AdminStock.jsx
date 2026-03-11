import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import { logAdminAction } from '../../lib/activityLogger'
import '../../styles/dashboard.css'

const TABS = ['Products', 'Groceries']

export default function AdminStock() {
    const [activeTab, setActiveTab] = useState('Products')
    const [products, setProducts] = useState([])
    const [groceries, setGroceries] = useState([])  // Array of {grocery, variants[]}
    const [stockLogs, setStockLogs] = useState([])
    const [groceryStockLogs, setGroceryStockLogs] = useState([])
    const [loading, setLoading] = useState(true)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    // Form state
    const [selectedItem, setSelectedItem] = useState('')    // product id OR variant id
    const [quantity, setQuantity] = useState('')
    const [adjustType, setAdjustType] = useState('ADD')     // 'ADD' | 'REDUCE'
    const [note, setNote] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 3000)
    }

    const fetchData = useCallback(async () => {
        setLoading(true)

        const [
            { data: pData },
            { data: gData },
            { data: lData },
            { data: glData },
        ] = await Promise.all([
            supabase.from('products').select('*').order('name'),
            supabase.from('groceries').select(`*, grocery_variants(*)`).order('name'),
            supabase.from('stock_logs').select(`id, type, quantity_kg, note, created_at, order_id, products(name)`).order('created_at', { ascending: false }).limit(50),
            supabase.from('grocery_stock_logs').select(`id, type, quantity, note, created_at, order_id, grocery_variants(name, groceries(name))`).order('created_at', { ascending: false }).limit(50),
        ])

        if (pData) setProducts(pData)
        if (gData) setGroceries(gData)
        if (lData) setStockLogs(lData)
        if (glData) setGroceryStockLogs(glData)
        setLoading(false)
    }, [])

    useEffect(() => { fetchData() }, [fetchData])

    useEffect(() => {
        const channels = [
            supabase.channel('stock-products').on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, fetchData).subscribe(),
            supabase.channel('stock-variants').on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_variants' }, fetchData).subscribe(),
            supabase.channel('stock-logs').on('postgres_changes', { event: '*', schema: 'public', table: 'stock_logs' }, fetchData).subscribe(),
            supabase.channel('stock-glogs').on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_stock_logs' }, fetchData).subscribe(),
        ]
        return () => channels.forEach(c => supabase.removeChannel(c))
    }, [fetchData])

    // Reset selection when tab changes
    useEffect(() => {
        setSelectedItem('')
        setQuantity('')
        setNote('')
        setAdjustType('ADD')
    }, [activeTab])

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!selectedItem || !quantity || Number(quantity) <= 0) return
        setIsSubmitting(true)
        try {
            if (activeTab === 'Products') {
                const { error } = await supabase.rpc('admin_adjust_product_stock', {
                    p_product_id: selectedItem,
                    p_quantity_kg: Number(quantity),
                    p_type: adjustType,
                    p_note: note || null,
                })
                if (error) throw error
            } else {
                const { error } = await supabase.rpc('admin_adjust_grocery_stock', {
                    p_variant_id: selectedItem,
                    p_quantity: Number(quantity),
                    p_type: adjustType,
                    p_note: note || null,
                })
                if (error) throw error
            }

            const itemName = activeTab === 'Products'
                ? products.find(p => p.id === selectedItem)?.name || 'Product'
                : groceryVariantOptions.find(v => v.id === selectedItem)?.label || 'Grocery Variant'

            await logAdminAction('Stock Adjustment', `${adjustType === 'ADD' ? 'Added' : 'Reduced'} ${quantity}${activeTab === 'Products' ? 'kg' : ' units'} for ${itemName}. Note: ${note || 'N/A'}`)

            showToast(`Stock ${adjustType === 'ADD' ? 'added' : 'reduced'} successfully!`)
            setSelectedItem('')
            setQuantity('')
            setNote('')
        } catch (err) {
            showToast(err.message || 'Failed to adjust stock.', 'error')
        } finally {
            setIsSubmitting(false)
        }
    }

    const formatDate = (iso) => new Date(iso).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    })

    // KPIs
    const totalProducts = products.length
    const totalVariants = groceries.reduce((acc, g) => acc + (g.grocery_variants?.length || 0), 0)
    const lowStockProducts = products.filter(p => p.stock_kg > 0 && p.stock_kg < 10).length
    const lowStockVariants = groceries.reduce((acc, g) => acc + (g.grocery_variants?.filter(v => v.stock > 0 && v.stock < 10) || []).length, 0)
    const oosProducts = products.filter(p => p.stock_kg <= 0).length
    const oosVariants = groceries.reduce((acc, g) => acc + (g.grocery_variants?.filter(v => v.stock <= 0) || []).length, 0)

    // Unified history (merge and sort)
    const combinedHistory = [
        ...stockLogs.map(l => ({
            id: l.id,
            created_at: l.created_at,
            type: l.type,
            qty: `${l.quantity_kg} kg`,
            itemName: l.products?.name || '—',
            category: 'Product',
            note: l.note,
            order_id: l.order_id,
        })),
        ...groceryStockLogs.map(l => ({
            id: l.id,
            created_at: l.created_at,
            type: l.type,
            qty: `${l.quantity}`,
            itemName: l.grocery_variants?.groceries?.name
                ? `${l.grocery_variants.groceries.name} (${l.grocery_variants.name})`
                : l.grocery_variants?.name || '—',
            category: 'Grocery',
            note: l.note,
            order_id: l.order_id,
        })),
    ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 60)

    const typeColor = (type) => ['ADD', 'RESTORE'].includes(type) ? '#4ade80' : '#f87171'
    const typeBadge = (type) => ['ADD', 'RESTORE'].includes(type) ? 'status-delivered' : 'status-cancelled'

    // For the form dropdown: flatten grocery variants
    const groceryVariantOptions = groceries.flatMap(g =>
        (g.grocery_variants || []).map(v => ({
            id: v.id,
            label: `${g.name} — ${v.name} (Stock: ${v.stock})`,
        }))
    )

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="stock"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Stock Management"
                    subtitle="Unified inventory control for products & groceries"
                    onMenuClick={() => setIsSidebarOpen(true)}
                    showLive
                />

                {/* KPI Strip */}
                <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '24px' }}>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--blue">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" /><path d="M16 3H8a2 2 0 00-2 2v2h12V5a2 2 0 00-2-2z" />
                            </svg>
                        </div>
                        <div>
                            <div className="stat-num">{totalProducts} / {totalVariants}</div>
                            <div className="stat-label">Products / Variants</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--amber">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg>
                        </div>
                        <div>
                            <div className="stat-num">{lowStockProducts + lowStockVariants}</div>
                            <div className="stat-label">Low Stock Items</div>
                        </div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--red" style={{ background: 'rgba(239,68,68,0.15)' }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
                            </svg>
                        </div>
                        <div>
                            <div className="stat-num">{oosProducts + oosVariants}</div>
                            <div className="stat-label">Out of Stock</div>
                        </div>
                    </div>
                </div>

                <div className="stock-grid">

                    {/* Left column */}
                    <div className="stock-left-col">

                        {/* Tabs + Stock Table */}
                        <div className="table-card">
                            <div className="table-header" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <h2 style={{ flex: 1 }}>Current Stock</h2>
                                <div style={{ display: 'flex', background: 'var(--card-bg)', borderRadius: 10, padding: '4px', border: '1px solid var(--border-color)', gap: 4 }}>
                                    {TABS.map(tab => (
                                        <button
                                            key={tab}
                                            onClick={() => setActiveTab(tab)}
                                            style={{
                                                padding: '6px 20px',
                                                borderRadius: 7,
                                                border: 'none',
                                                cursor: 'pointer',
                                                fontSize: '0.82rem',
                                                fontWeight: 600,
                                                transition: 'all 0.2s',
                                                background: activeTab === tab ? 'var(--primary)' : 'transparent',
                                                color: activeTab === tab ? '#000' : 'var(--text-color)',
                                            }}
                                        >
                                            {tab}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {loading ? (
                                <div className="table-loading"><div className="spinner" /></div>
                            ) : activeTab === 'Products' ? (
                                <div className="table-wrapper">
                                    <table className="data-table">
                                        <thead><tr><th>Product</th><th>Price/kg</th><th>Stock</th><th>Last Updated</th></tr></thead>
                                        <tbody>
                                            {products.map(p => (
                                                <tr key={p.id}>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                                            {p.thumbnail_url
                                                                ? <img src={p.thumbnail_url} alt={p.name} style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} />
                                                                : <div style={{ width: 38, height: 38, borderRadius: 6, background: 'var(--card-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🌾</div>
                                                            }
                                                            <div>
                                                                <strong>{p.name}</strong>
                                                                <div style={{ fontSize: '0.78rem', color: 'var(--text-color)' }}>{p.weight_kg}kg pack</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>₹{p.price}/kg</td>
                                                    <td>
                                                        <span className={`status-badge ${p.stock_kg <= 0 ? 'status-cancelled' : p.stock_kg < 10 ? 'status-pending' : 'status-delivered'}`}>
                                                            {p.stock_kg} kg
                                                        </span>
                                                    </td>
                                                    <td className="td-date">{formatDate(p.updated_at)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="data-table">
                                        <thead><tr><th>Grocery / Variant</th><th>Category</th><th>Selling Price</th><th>Stock</th><th>Last Updated</th></tr></thead>
                                        <tbody>
                                            {groceries.map(g => (
                                                (g.grocery_variants || []).map(v => (
                                                    <tr key={v.id}>
                                                        <td>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                                                {g.thumbnail_url
                                                                    ? <img src={g.thumbnail_url} alt={g.name} style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} />
                                                                    : <div style={{ width: 38, height: 38, borderRadius: 6, background: 'var(--card-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🥕</div>
                                                                }
                                                                <div>
                                                                    <strong>{g.name}</strong>
                                                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-color)' }}>{v.name}</div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td style={{ color: 'var(--text-color)', fontSize: '0.82rem' }}>{g.category || '—'}</td>
                                                        <td>₹{v.selling_price}</td>
                                                        <td>
                                                            <span className={`status-badge ${v.stock <= 0 ? 'status-cancelled' : v.stock < 10 ? 'status-pending' : 'status-delivered'}`}>
                                                                {v.stock} units
                                                            </span>
                                                        </td>
                                                        <td className="td-date">{formatDate(v.updated_at)}</td>
                                                    </tr>
                                                ))
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Unified Stock History */}
                        <div className="table-card">
                            <div className="table-header">
                                <h2>Stock History <span style={{ fontSize: '0.78rem', color: 'var(--text-color)', fontWeight: 400 }}>— last 60 events across all items</span></h2>
                            </div>
                            {combinedHistory.length === 0 ? (
                                <div className="table-empty"><div className="empty-icon">📊</div><p>No stock movements yet.</p></div>
                            ) : (
                                <div className="table-wrapper">
                                    <table className="data-table">
                                        <thead>
                                            <tr><th>Date</th><th>Item</th><th>Type</th><th>Source</th><th>Qty</th><th>Note / Order</th></tr>
                                        </thead>
                                        <tbody>
                                            {combinedHistory.map(log => (
                                                <tr key={`${log.category}-${log.id}`}>
                                                    <td className="td-date">{formatDate(log.created_at)}</td>
                                                    <td><strong>{log.itemName}</strong></td>
                                                    <td>
                                                        <span className={`status-badge ${typeBadge(log.type)}`}>{log.type}</span>
                                                    </td>
                                                    <td>
                                                        <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: 12, background: log.category === 'Product' ? 'rgba(59,130,246,0.15)' : 'rgba(251,191,36,0.12)', color: log.category === 'Product' ? '#60a5fa' : '#fbbf24', fontWeight: 600 }}>
                                                            {log.category}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <strong style={{ color: typeColor(log.type) }}>
                                                            {['ADD', 'RESTORE'].includes(log.type) ? '+' : '−'}{log.qty}
                                                        </strong>
                                                    </td>
                                                    <td style={{ color: 'var(--text-color)', fontSize: '0.82rem' }}>
                                                        {log.order_id ? `Order #${log.order_id.slice(0, 8).toUpperCase()}` : log.note || '—'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right column: Adjust Stock Form */}
                    <div className="stock-right-col">
                        <h2 style={{ fontSize: '1.1rem', marginBottom: '20px', fontWeight: 700, color: 'var(--text-color)', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></svg>
                            Adjust Stock — {activeTab}
                        </h2>

                        {/* ADD / REDUCE toggle */}
                        <div style={{ display: 'flex', background: 'var(--card-bg)', borderRadius: 10, padding: 4, border: '1px solid var(--border-color)', gap: 4, marginBottom: 20 }}>
                            {['ADD', 'REDUCE'].map(t => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => setAdjustType(t)}
                                    style={{
                                        flex: 1, padding: '8px', borderRadius: 7, cursor: 'pointer',
                                        fontWeight: 700, fontSize: '0.82rem', transition: 'all 0.2s',
                                        background: adjustType === t
                                            ? (t === 'ADD' ? 'rgba(74,222,128,0.2)' : 'rgba(248,113,113,0.2)')
                                            : 'transparent',
                                        color: adjustType === t
                                            ? (t === 'ADD' ? '#4ade80' : '#f87171')
                                            : 'var(--text-color)',
                                        border: adjustType === t
                                            ? (t === 'ADD' ? '1px solid rgba(74,222,128,0.4)' : '1px solid rgba(248,113,113,0.4)')
                                            : '1px solid transparent',
                                    }}
                                >
                                    {t === 'ADD' ? '+ ADD' : '− REDUCE'}
                                </button>
                            ))}
                        </div>

                        <form onSubmit={handleSubmit} className="modal-form" style={{ marginTop: 0 }}>
                            <div className="form-group">
                                <label>{activeTab === 'Products' ? 'Select Product' : 'Select Grocery Variant'}</label>
                                <select
                                    className="form-input"
                                    value={selectedItem}
                                    onChange={e => setSelectedItem(e.target.value)}
                                    required
                                >
                                    <option value="" disabled>Choose an item...</option>
                                    {activeTab === 'Products'
                                        ? products.map(p => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} (Stock: {p.stock_kg} kg)
                                            </option>
                                        ))
                                        : groceryVariantOptions.map(v => (
                                            <option key={v.id} value={v.id}>{v.label}</option>
                                        ))
                                    }
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Quantity {activeTab === 'Products' ? '(kg)' : '(units)'}</label>
                                <input
                                    className="form-input"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={quantity}
                                    onChange={e => setQuantity(e.target.value)}
                                    placeholder="e.g. 50"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Note <span style={{ color: 'var(--text-color)', fontWeight: 400 }}>(Optional)</span></label>
                                <textarea
                                    className="form-input form-textarea"
                                    value={note}
                                    onChange={e => setNote(e.target.value)}
                                    placeholder="e.g. Received from supplier A"
                                    rows={2}
                                />
                            </div>

                            <button
                                type="submit"
                                className="btn-primary"
                                style={{
                                    marginTop: '0.5rem',
                                    background: adjustType === 'ADD'
                                        ? 'linear-gradient(135deg, #10b981, #059669)'
                                        : 'linear-gradient(135deg, #ef4444, #dc2626)',
                                }}
                                disabled={isSubmitting}
                            >
                                {isSubmitting
                                    ? <span className="btn-spinner btn-spinner--dark" />
                                    : `${adjustType === 'ADD' ? '+ Add' : '− Reduce'} Stock`
                                }
                            </button>
                        </form>

                        {/* Quick info */}
                        {selectedItem && activeTab === 'Products' && (() => {
                            const p = products.find(x => x.id === selectedItem)
                            return p ? (
                                <div style={{ marginTop: 20, padding: '12px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.07)' }}>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-color)', marginBottom: 4 }}>Current stock</div>
                                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: p.stock_kg <= 0 ? '#f87171' : p.stock_kg < 10 ? '#fbbf24' : '#4ade80' }}>
                                        {p.stock_kg} kg
                                    </div>
                                </div>
                            ) : null
                        })()}

                        {selectedItem && activeTab === 'Groceries' && (() => {
                            const found = groceries.flatMap(g => g.grocery_variants || []).find(v => v.id === selectedItem)
                            return found ? (
                                <div style={{ marginTop: 20, padding: '12px 14px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.07)' }}>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--text-color)', marginBottom: 4 }}>Current stock</div>
                                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: found.stock <= 0 ? '#f87171' : found.stock < 10 ? '#fbbf24' : '#4ade80' }}>
                                        {found.stock} units
                                    </div>
                                </div>
                            ) : null
                        })()}
                    </div>
                </div>

                {toast && (
                    <div className={`page-toast ${toast.type === 'error' ? 'page-toast--error' : ''}`}>
                        {toast.type !== 'error' ? '✅' : '❌'} {toast.msg}
                    </div>
                )}
            </main>
        </div>
    )
}
