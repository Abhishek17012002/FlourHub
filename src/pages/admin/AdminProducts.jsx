import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import ProductFormModal from '../../components/ProductFormModal'
import { logAdminAction } from '../../lib/activityLogger'
import '../../styles/dashboard.css'
import '../../styles/products.css'

export default function AdminProducts() {
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [showModal, setShowModal] = useState(false)
    const [editProduct, setEditProduct] = useState(null)
    const [deleting, setDeleting] = useState(null)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 3500)
    }

    const fetchProducts = useCallback(async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('products')
            .select('*')
            .order('created_at', { ascending: false })
        if (!error) setProducts(data || [])
        setLoading(false)
    }, [])

    useEffect(() => { fetchProducts() }, [fetchProducts])

    // Realtime sync
    useEffect(() => {
        const ch = supabase
            .channel('admin-products-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, fetchProducts)
            .subscribe()
        return () => supabase.removeChannel(ch)
    }, [fetchProducts])

    const handleDelete = async (product) => {
        if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return
        setDeleting(product.id)
        const { error } = await supabase
            .from('products')
            .update({ is_active: false })
            .eq('id', product.id)
        setDeleting(null)
        if (error) { showToast(error.message, 'error'); return }
        await logAdminAction('Delete Product', `Archived product: ${product.name}`)
        showToast(`"${product.name}" removed`)
        fetchProducts()
    }

    const handleToggleActive = async (product) => {
        const newStatus = !product.is_active
        const { error } = await supabase.from('products').update({ is_active: newStatus }).eq('id', product.id)
        if (!error) {
            await logAdminAction('Toggle Product Status', `${newStatus ? 'Activated' : 'Deactivated'} product: ${product.name}`)
        }
        fetchProducts()
    }

    const handleSaved = (savedProduct) => {
        const wasEditing = !!editProduct
        setShowModal(false)
        setEditProduct(null)

        const actionLabel = wasEditing ? 'Edit Product' : 'Add Product'
        const details = wasEditing
            ? `Updated product details for: ${savedProduct?.name || 'Unknown'}`
            : `Created new product: ${savedProduct?.name || 'Unknown'}`

        logAdminAction(actionLabel, details)
        showToast(wasEditing ? 'Product updated!' : 'Product added!')
        fetchProducts()
    }

    const filtered = products.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase())
    )

    const formatPrice = (n) => `₹${Number(n).toLocaleString('en-IN')}`

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="products"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                {/* Topbar */}
                <DashboardHeader
                    title="Products"
                    subtitle="Manage your flour product catalogue"
                    onMenuClick={() => setIsSidebarOpen(true)}
                >
                    <button className="btn-primary btn-primary--sm" onClick={() => { setEditProduct(null); setShowModal(true) }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        Add Product
                    </button>
                </DashboardHeader>

                {/* Stats */}
                <div className="stats-grid stats-grid--4">
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--blue">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" />
                                <path d="M16 3H8a2 2 0 00-2 2v2h12V5a2 2 0 00-2-2z" />
                            </svg>
                        </div>
                        <div><div className="stat-num">{products.length}</div><div className="stat-label">Total Products</div></div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--green">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                            </svg>
                        </div>
                        <div><div className="stat-num">{products.filter(p => p.is_active).length}</div><div className="stat-label">Active</div></div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--amber">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                                <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg>
                        </div>
                        <div><div className="stat-num">{products.filter(p => p.stock_kg < 10).length}</div><div className="stat-label">Low Stock</div></div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--red">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" /><line x1="8" y1="12" x2="16" y2="12" />
                            </svg>
                        </div>
                        <div><div className="stat-num">{products.filter(p => p.stock_kg <= 0).length}</div><div className="stat-label">Out of Stock</div></div>
                    </div>
                </div>

                {/* Search */}
                <div className="search-bar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search products..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    {search && <button onClick={() => setSearch('')} className="search-clear">×</button>}
                </div>

                {/* Product Grid */}
                {loading ? (
                    <div className="table-loading"><div className="spinner" /><p>Loading products...</p></div>
                ) : filtered.length === 0 ? (
                    <div className="table-empty">
                        <div className="empty-icon">📦</div>
                        <p>{search ? 'No products match your search.' : 'No products yet.'}</p>
                        {!search && <button className="btn-primary btn-primary--sm" onClick={() => setShowModal(true)}>Add First Product</button>}
                    </div>
                ) : (
                    <div className="admin-product-grid">
                        {filtered.map(product => (
                            <div key={product.id} className={`admin-product-card ${!product.is_active ? 'admin-product-card--inactive' : ''}`}>
                                {/* Thumbnail */}
                                <div className="admin-thumb">
                                    {product.thumbnail_url ? (
                                        <img src={product.thumbnail_url} alt={product.name} loading="lazy" />
                                    ) : (
                                        <div className="thumb-placeholder">
                                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                                <rect x="3" y="3" width="18" height="18" rx="2" />
                                                <circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
                                            </svg>
                                        </div>
                                    )}
                                    {/* Status badge */}
                                    {!product.is_active && <div className="inactive-badge">Inactive</div>}
                                    {product.stock_kg === 0 && product.is_active && <div className="out-of-stock-badge">Out of Stock</div>}
                                    {product.stock_kg > 0 && product.stock_kg < 10 && product.is_active && (
                                        <div className="low-stock-badge">Low Stock</div>
                                    )}
                                </div>

                                {/* Info */}
                                <div className="admin-product-info">
                                    <h3 className="admin-product-name">{product.name}</h3>
                                    <div className="admin-product-meta">
                                        <span className="price-tag">{formatPrice(product.price)}<span>/kg</span></span>
                                        <span className="weight-tag">Pack: {product.weight_kg}kg</span>
                                    </div>
                                    <div className="stock-bar-wrap">
                                        <div className="stock-label">
                                            <span>Stock</span>
                                            <span className={product.stock_kg < 10 ? 'stock-low' : ''}>{product.stock_kg}kg</span>
                                        </div>
                                        <div className="stock-bar">
                                            <div
                                                className={`stock-fill ${product.stock_kg < 10 ? 'stock-fill--low' : ''}`}
                                                style={{ width: `${Math.min((product.stock_kg / 1000) * 100, 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                    {product.description && (
                                        <p className="admin-product-desc">{product.description}</p>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="admin-product-actions">
                                    <button
                                        className="action-btn action-btn--toggle"
                                        onClick={() => handleToggleActive(product)}
                                        title={product.is_active ? 'Deactivate' : 'Activate'}
                                    >
                                        {product.is_active ? (
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
                                                <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19M1 1l22 22" />
                                            </svg>
                                        ) : (
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                                            </svg>
                                        )}
                                    </button>
                                    <button
                                        className="action-btn action-btn--edit"
                                        onClick={() => { setEditProduct(product); setShowModal(true) }}
                                    >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                                            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                                        </svg>
                                        Edit
                                    </button>
                                    <button
                                        className="action-btn action-btn--delete"
                                        onClick={() => handleDelete(product)}
                                        disabled={deleting === product.id}
                                    >
                                        {deleting === product.id ? <span className="btn-spinner btn-spinner--sm" /> : (
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                <polyline points="3 6 5 6 21 6" />
                                                <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" />
                                            </svg>
                                        )}
                                        Delete
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Toast */}
                {toast && (
                    <div className={`page-toast ${toast.type === 'error' ? 'page-toast--error' : ''}`}>
                        {toast.type !== 'error' ? '✅' : '❌'} {toast.msg}
                    </div>
                )}
            </main>

            {/* Modal */}
            {showModal && (
                <ProductFormModal
                    product={editProduct}
                    onClose={() => { setShowModal(false); setEditProduct(null) }}
                    onSaved={handleSaved}
                />
            )}
        </div>
    )
}
