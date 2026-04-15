import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import ProductFormModal from '../../components/ProductFormModal'
import GroceryFormModal from '../../components/GroceryFormModal'
import GroceryStockModal from '../../components/GroceryStockModal'
import { logAdminAction } from '../../lib/activityLogger'
import '../../styles/dashboard.css'
import '../../styles/products.css'

export default function AdminProducts() {
    const [products, setProducts] = useState([])
    const [groceries, setGroceries] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [activeTab, setActiveTab] = useState('all') // 'all', 'flour', 'groceries'
    
    // Modals state
    const [showProductModal, setShowProductModal] = useState(false)
    const [showGroceryModal, setShowGroceryModal] = useState(false)
    const [editItem, setEditItem] = useState(null)
    const [stockModal, setStockModal] = useState({ open: false, variant: null })
    
    const [deleting, setDeleting] = useState(null)
    const [adBusyId, setAdBusyId] = useState(null)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 3500)
    }

    const fetchData = useCallback(async () => {
        setLoading(true)
        // Fetch Flour Products
        const { data: flours, error: flourErr } = await supabase
            .from('products')
            .select('*')
            .order('created_at', { ascending: false })
        
        // Fetch Groceries with variants
        const { data: grocs, error: grocErr } = await supabase
            .from('groceries')
            .select('*, grocery_variants(*)')
            .order('created_at', { ascending: false })

        if (!flourErr) setProducts(flours || [])
        if (!grocErr) setGroceries(grocs || [])
        setLoading(false)
    }, [])

    useEffect(() => { fetchData() }, [fetchData])

    // Realtime sync
    useEffect(() => {
        const ch = supabase
            .channel('admin-products-unified')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, fetchData)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'groceries' }, fetchData)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_variants' }, fetchData)
            .subscribe()
        return () => supabase.removeChannel(ch)
    }, [fetchData])

    const handleDelete = async (item, type) => {
        if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return
        setDeleting(item.id)
        
        const table = type === 'flour' ? 'products' : 'groceries'
        const { error } = await supabase.from(table).delete().eq('id', item.id)
        
        setDeleting(null)
        if (error) { showToast(error.message, 'error'); return }
        
        await logAdminAction(`Delete ${type === 'flour' ? 'Product' : 'Grocery'}`, `Removed item: ${item.name}`)
        showToast(`"${item.name}" removed`)
        fetchData()
    }

    const handleToggleActive = async (item, type) => {
        const newStatus = !item.is_active
        const table = type === 'flour' ? 'products' : 'groceries'
        const payload = newStatus ? { is_active: true } : { is_active: false, is_advertised: false }
        const { error } = await supabase.from(table).update(payload).eq('id', item.id)
        
        if (!error) {
            await logAdminAction('Toggle Status', `${newStatus ? 'Activated' : 'Deactivated'} ${type}: ${item.name}`)
            fetchData()
        } else {
            showToast(error.message, 'error')
        }
    }

    const handleToggleAdvertised = async (item, type) => {
        if (!item.is_active || adBusyId) return
        const newValue = !item.is_advertised
        const prevValue = !!item.is_advertised
        const table = type === 'flour' ? 'products' : 'groceries'

        setAdBusyId(item.id)
        if (type === 'flour') {
            setProducts((ps) => ps.map((p) => (p.id === item.id ? { ...p, is_advertised: newValue } : p)))
        } else {
            setGroceries((gs) => gs.map((g) => (g.id === item.id ? { ...g, is_advertised: newValue } : g)))
        }

        const { error } = await supabase
            .from(table)
            .update({ is_advertised: newValue })
            .eq('id', item.id)

        setAdBusyId(null)

        if (error) {
            if (type === 'flour') {
                setProducts((ps) => ps.map((p) => (p.id === item.id ? { ...p, is_advertised: prevValue } : p)))
            } else {
                setGroceries((gs) => gs.map((g) => (g.id === item.id ? { ...g, is_advertised: prevValue } : g)))
            }
            showToast(error.message, 'error')
            return
        }

        await logAdminAction('Toggle Advertisement', `${newValue ? 'Advertised' : 'Un-advertised'} ${type}: ${item.name}`)
        showToast(newValue ? 'Homepage ad ON' : 'Homepage ad OFF')
    }

    const handleSaved = (savedItem, type) => {
        setShowProductModal(false)
        setShowGroceryModal(false)
        setEditItem(null)

        const actionLabel = editItem ? `Edit ${type}` : `Add ${type}`
        logAdminAction(actionLabel, `Processed item: ${savedItem?.name || 'Unknown'}`)
        showToast(editItem ? 'Updated successfully!' : 'Added successfully!')
        fetchData()
    }

    const formatPrice = (n) => `₹${Number(n).toLocaleString('en-IN')}`

    // Merge for stats and list
    const combined = [
        ...products.map(p => ({ ...p, type: 'flour' })),
        ...groceries.map(g => ({ ...g, type: 'grocery' }))
    ]

    const filtered = combined.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase())
        if (activeTab === 'all') return matchesSearch
        return matchesSearch && p.type === activeTab
    })

    // Consolidated Stats
    const stats = {
        total: combined.length,
        active: combined.filter(c => c.is_active).length,
        lowStock: products.filter(p => p.stock_kg < 10).length + 
                  groceries.reduce((sum, g) => sum + (g.grocery_variants?.some(v => v.stock > 0 && v.stock < 10) ? 1 : 0), 0),
        outOfStock: products.filter(p => p.stock_kg <= 0).length +
                    groceries.reduce((sum, g) => sum + (g.grocery_variants?.every(v => v.stock <= 0) ? 1 : 0), 0)
    }

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="products"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Products & Groceries"
                    subtitle="Manage your entire product catalogue from one place"
                    onMenuClick={() => setIsSidebarOpen(true)}
                >
                    <div className="header-actions">
                        <button className="btn-secondary btn-secondary--sm" onClick={() => { setEditItem(null); setShowGroceryModal(true) }}>
                            + Add Grocery
                        </button>
                        <button className="btn-primary btn-primary--sm" onClick={() => { setEditItem(null); setShowProductModal(true) }}>
                            + Add Flour
                        </button>
                    </div>
                </DashboardHeader>

                {/* Stats */}
                <div className="stats-grid stats-grid--4">
                    <div className="stat-card">
                        <div className="stat-num">{stats.total}</div>
                        <div className="stat-label">Total Items</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-num">{stats.active}</div>
                        <div className="stat-label">Active</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-num color-amber">{stats.lowStock}</div>
                        <div className="stat-label">Low Stock</div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-num color-red">{stats.outOfStock}</div>
                        <div className="stat-label">Out of Stock</div>
                    </div>
                </div>

                {/* Filters */}
                <div className="admin-controls">
                    <div className="admin-tabs">
                        <button className={`admin-tab ${activeTab === 'all' ? 'admin-tab--active' : ''}`} onClick={() => setActiveTab('all')}>All</button>
                        <button className={`admin-tab ${activeTab === 'flour' ? 'admin-tab--active' : ''}`} onClick={() => setActiveTab('flour')}>Flour</button>
                        <button className={`admin-tab ${activeTab === 'grocery' ? 'admin-tab--active' : ''}`} onClick={() => setActiveTab('grocery')}>Groceries</button>
                    </div>

                    <div className="search-bar">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            type="text"
                            placeholder="Search catalogue..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="table-loading"><div className="spinner" /><p>Loading catalogue...</p></div>
                ) : filtered.length === 0 ? (
                    <div className="table-empty">
                        <div className="empty-icon">📦</div>
                        <p>{search ? 'No items match your search.' : 'Your catalogue is empty.'}</p>
                    </div>
                ) : (
                    <div className="admin-product-grid">
                        {filtered.map(item => {
                            const isFlour = item.type === 'flour'
                            const primaryVar = !isFlour ? item.grocery_variants?.[0] : null
                            const mainPrice = isFlour ? item.price : (primaryVar?.selling_price || 0)
                            const priceSuffix = isFlour ? '/kg' : (primaryVar?.unit ? `/${primaryVar.unit}` : '')
                            const packLabel = isFlour ? `Pack: ${item.weight_kg}kg` : (primaryVar ? `${primaryVar.name}` : '')
                            
                            const totalStock = isFlour ? item.stock_kg : item.grocery_variants?.reduce((s, v) => s + v.stock, 0) || 0
                            const stockLabel = isFlour ? `${totalStock}kg` : `${totalStock} total`
                            const isLow = isFlour ? item.stock_kg < 10 : item.grocery_variants?.some(v => v.stock > 0 && v.stock < 10)
                            const isOOS = isFlour ? item.stock_kg <= 0 : item.grocery_variants?.every(v => v.stock <= 0)

                            return (
                                <div key={item.id} className={`admin-product-card ${!item.is_active ? 'admin-product-card--inactive' : ''}`}>
                                    <div className="admin-thumb">
                                        {item.thumbnail_url ? <img src={item.thumbnail_url} alt={item.name} loading="lazy" /> : (
                                            <div className="thumb-placeholder">{isFlour ? '🌾' : '📦'}</div>
                                        )}
                                        {!item.is_active && <div className="inactive-badge">Inactive</div>}
                                        {isOOS && item.is_active && <div className="out-of-stock-badge">Out of Stock</div>}
                                        {isLow && !isOOS && item.is_active && <div className="low-stock-badge">Low Stock</div>}
                                        <div className="type-badge">{item.type}</div>
                                    </div>

                                    <div className="admin-product-info">
                                        <h3 className="admin-product-name">{item.name}</h3>
                                        <div className="admin-product-meta">
                                            <span className="price-tag">{formatPrice(mainPrice)}<span>{priceSuffix}</span></span>
                                            {packLabel && <span className="weight-tag">{packLabel}</span>}
                                        </div>
                                        
                                        <div className="stock-section">
                                            <div className="stock-header">
                                                <div className="stock-label">
                                                    <span>Stock</span>
                                                    <span className={isLow ? 'stock-low' : ''}>{stockLabel}</span>
                                                </div>
                                            </div>
                                            
                                            {/* Visual Progress Bar */}
                                            <div className="stock-bar" style={{ marginTop: '6px' }}>
                                                <div 
                                                    className={`stock-fill ${isLow ? 'stock-fill--low' : ''}`} 
                                                    style={{ width: `${Math.min(100, (totalStock / (isFlour ? 200 : 100)) * 100)}%` }} 
                                                />
                                            </div>

                                            {/* Show variant status dots only if there are multiple variants */}
                                            {!isFlour && item.grocery_variants?.length > 1 && (
                                                <div className="variants-summary">
                                                    {item.grocery_variants.map(v => (
                                                        <span key={v.id} className={`v-dot ${v.stock <= 0 ? 'v-dot--oos' : v.stock < 10 ? 'v-dot--low' : ''}`} title={`${v.name}: ${v.stock} stock`} />
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="admin-product-actions">
                                         <button 
                                            className={`action-btn action-btn--ad ${item.is_advertised ? 'action-btn--ad-on' : ''}`}
                                            onClick={() => handleToggleAdvertised(item, item.type)}
                                            disabled={!item.is_active || adBusyId === item.id}
                                            title={!item.is_active ? 'Activate item to advertise' : (item.is_advertised ? 'Remove from homepage ads' : 'Show on homepage ads')}
                                        >
                                            <span className={`ad-dot ${item.is_advertised ? 'ad-dot--on' : ''}`}></span>
                                            {item.is_advertised ? 'Ad ON' : 'Ad OFF'}
                                        </button>
                                        <button className="action-btn action-btn--toggle" onClick={() => handleToggleActive(item, item.type)}>
                                            {item.is_active ? 'Hide' : 'Show'}
                                        </button>
                                        <button className="action-btn action-btn--edit" onClick={() => {
                                            setEditItem(item)
                                            if (isFlour) setShowProductModal(true)
                                            else setShowGroceryModal(true)
                                        }}>Edit</button>
                                        <button className="action-btn action-btn--delete" onClick={() => handleDelete(item, item.type)}>
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}
            </main>

            {/* Modals */}
            {showProductModal && (
                <ProductFormModal
                    product={editItem}
                    onClose={() => { setShowProductModal(false); setEditItem(null) }}
                    onSaved={(data) => handleSaved(data, 'Flour')}
                />
            )}
            {showGroceryModal && (
                <GroceryFormModal
                    grocery={editItem}
                    onClose={() => { setShowGroceryModal(false); setEditItem(null) }}
                    onSaved={(data) => handleSaved(data, 'Grocery')}
                />
            )}
            {stockModal.open && (
                <GroceryStockModal
                    variant={stockModal.variant}
                    onClose={() => setStockModal({ open: false, variant: null })}
                    onSaved={() => { setStockModal({ open: false, variant: null }); fetchData(); showToast('Stock updated'); }}
                />
            )}

            {toast && <div className={`page-toast ${toast.type === 'error' ? 'page-toast--error' : ''}`}>{toast.msg}</div>}

            <style>{`
                .header-actions { display: flex; gap: 0.75rem; }
                .admin-controls { display: flex; flex-direction: column; gap: 1rem; margin-bottom: 2rem; }
                .admin-tabs { display: flex; gap: 0.5rem; }
                .admin-tab { 
                    padding: 0.5rem 1.25rem; border-radius: 8px; border: 1px solid var(--border-color); 
                    background: var(--card-bg); color: var(--text-color); font-size: 0.85rem; font-weight: 600; cursor: pointer; transition: 0.2s;
                }
                .admin-tab--active { background: #fbbf24; color: #000; border-color: #fbbf24; }
                
                .type-badge {
                    position: absolute; top: 10px; left: 10px; padding: 4px 8px; border-radius: 4px;
                    background: rgba(0,0,0,0.6); color: #fff; font-size: 0.65rem; font-weight: 700; text-transform: uppercase;
                }
                
                .variants-summary { display: flex; gap: 4px; margin-top: 4px; flex-wrap: wrap; }
                .v-dot { width: 6px; height: 6px; border-radius: 50%; background: #10b981; }
                .v-dot--low { background: #f59e0b; }
                .v-dot--oos { background: #ef4444; }
                
                .stock-section { margin-top: 10px; min-height: 48px; border-top: 1px solid rgba(255,255,255,0.03); padding-top: 8px; }
                .stock-header { display: flex; flex-direction: column; gap: 2px; }
                
                .color-amber { color: #fbbf24; }
                .color-red { color: #f87171; }
            `}</style>
        </div>
    )
}
