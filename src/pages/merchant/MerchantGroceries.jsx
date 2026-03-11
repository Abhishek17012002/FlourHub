import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useCart } from '../../contexts/CartContext'
import MerchantSidebar from '../../components/MerchantSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import CartDrawer from '../../components/CartDrawer'
import '../../styles/dashboard.css'
import '../../styles/products.css'

export default function MerchantGroceries() {
    const [groceries, setGroceries] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [cartOpen, setCartOpen] = useState(false)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const [selectedVariants, setSelectedVariants] = useState({}) // groceryId -> variantId
    const { addToCart, items, itemCount } = useCart()

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 2500)
    }

    const fetchGroceries = useCallback(async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('groceries')
            .select(`
                *,
                grocery_variants (*)
            `)
            .eq('is_active', true)
            .order('name')
        if (!error) {
            setGroceries(data || [])
            // Default selected variant for each grocery = first variant
            const defaults = {}
                ; (data || []).forEach(g => {
                    if (g.grocery_variants?.length > 0) {
                        defaults[g.id] = g.grocery_variants[0].id
                    }
                })
            setSelectedVariants(defaults)
        }
        setLoading(false)
    }, [])

    useEffect(() => { fetchGroceries() }, [fetchGroceries])

    // Real-time: groceries or variants changes
    useEffect(() => {
        const ch = supabase
            .channel('merchant-groceries-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'groceries' }, fetchGroceries)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_variants' }, fetchGroceries)
            .subscribe()
        return () => supabase.removeChannel(ch)
    }, [fetchGroceries])

    const handleAddToCart = (grocery, variant) => {
        if (!variant || variant.stock <= 0) return
        addToCart(grocery, 1, variant)
        showToast(`${grocery.name} (${variant.name}) added to cart!`)
    }

    const handleOrderPlaced = (orderId) => {
        setCartOpen(false)
        showToast(`Order #${orderId.slice(0, 8).toUpperCase()} placed successfully! 🎉`)
        fetchGroceries()
    }

    const inCart = (variantId) => items.find(i => i.grocery_variant_id === variantId)

    const filtered = groceries.filter(g =>
        g.name.toLowerCase().includes(search.toLowerCase()) ||
        g.category?.toLowerCase().includes(search.toLowerCase())
    )

    const formatPrice = (n) => `₹${Number(n).toLocaleString('en-IN')}`

    return (
        <div className="dashboard-layout">
            <MerchantSidebar
                activeTab="shop"
                onCartOpen={() => setCartOpen(true)}
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Groceries"
                    subtitle="Order premium quality grocery items"
                    onMenuClick={() => setIsSidebarOpen(true)}
                >
                    <button className="cart-open-btn" onClick={() => setCartOpen(true)}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                            <path d="M1 1h4l2.68 13.39a2 2 0 001.99 1.61h9.72a2 2 0 001.99-1.61L23 6H6" />
                        </svg>
                        Cart
                        {itemCount > 0 && <span className="cart-badge">{itemCount}</span>}
                    </button>
                </DashboardHeader>

                <div className="search-bar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search groceries or categories..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    {search && <button onClick={() => setSearch('')} className="search-clear">×</button>}
                </div>

                {loading ? (
                    <div className="table-loading"><div className="spinner" /><p>Loading groceries...</p></div>
                ) : filtered.length === 0 ? (
                    <div className="table-empty">
                        <div className="empty-icon">🥕</div>
                        <p>{search ? 'No groceries match your search.' : 'No groceries available yet.'}</p>
                    </div>
                ) : (
                    <div className="product-grid">
                        {filtered.map(grocery => {
                            const variants = grocery.grocery_variants || []
                            const selVarId = selectedVariants[grocery.id] || variants[0]?.id
                            const variant = variants.find(v => v.id === selVarId) || variants[0]
                            const cartItem = variant ? inCart(variant.id) : null
                            const outOfStock = !variant || variant.stock <= 0
                            const lowStock = variant && variant.stock > 0 && variant.stock < 10

                            return (
                                <div
                                    key={grocery.id}
                                    className={`product-card ${outOfStock ? 'product-card--oos' : ''}`}
                                >
                                    {/* Thumbnail */}
                                    <div className="product-thumb-wrap">
                                        {grocery.thumbnail_url ? (
                                            <img src={grocery.thumbnail_url} alt={grocery.name} className="product-thumb" loading="lazy" />
                                        ) : (
                                            <div className="product-thumb product-thumb--placeholder">
                                                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                                    <path d="M12 2C8 4 4 8 4 12c0 5 4 9 8 10 4-1 8-5 8-10 0-4-4-8-8-10z" />
                                                    <path d="M12 6c0 0-4 3-4 6s2 5 4 5 4-2 4-5-4-6-4-6z" />
                                                </svg>
                                            </div>
                                        )}
                                        {outOfStock && <div className="out-of-stock-overlay">Out of Stock</div>}
                                        {lowStock && !outOfStock && (
                                            <div className="low-stock-chip">⚠️ Only {variant.stock} left</div>
                                        )}
                                        {cartItem && (
                                            <div className="in-cart-chip">✓ In cart ({cartItem.quantity_kg})</div>
                                        )}
                                    </div>

                                    {/* Info */}
                                    <div className="product-card-body">
                                        <h3 className="product-name">{grocery.name}</h3>
                                        {grocery.description && (
                                            <p className="product-desc">{grocery.description}</p>
                                        )}

                                        <div className="product-meta">
                                            <div className="product-price">
                                                <span className="price-main">{variant ? formatPrice(variant.selling_price) : '—'}</span>
                                                <span className="price-unit">/{variant?.unit || 'unit'}</span>
                                            </div>
                                            {variant && <div className="product-weight-badge">{variant.name}</div>}
                                        </div>

                                        {/* Variant selector (if multiple variants) */}
                                        {variants.length > 1 && (
                                            <div className="grocery-variant-tabs">
                                                {variants.map(v => (
                                                    <button
                                                        key={v.id}
                                                        className={`gv-tab ${selVarId === v.id ? 'gv-tab--active' : ''} ${v.stock <= 0 ? 'gv-tab--oos' : ''}`}
                                                        onClick={() => setSelectedVariants(prev => ({ ...prev, [grocery.id]: v.id }))}
                                                        title={v.stock <= 0 ? 'Out of stock' : ''}
                                                    >
                                                        {v.name}
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        <div className="product-stock">
                                            <div className="stock-row">
                                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <path d="M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" />
                                                    <path d="M16 3H8a2 2 0 00-2 2v2h12V5a2 2 0 00-2-2z" />
                                                </svg>
                                                <span className={lowStock ? 'stock-low' : ''}>
                                                    {outOfStock
                                                        ? 'Out of stock'
                                                        : `${variant.stock} ${variant.unit || 'units'} available`}
                                                </span>
                                            </div>
                                        </div>

                                        <button
                                            className={`product-add-btn ${outOfStock ? 'product-add-btn--disabled' : ''} ${cartItem ? 'product-add-btn--added' : ''}`}
                                            onClick={() => handleAddToCart(grocery, variant)}
                                            disabled={outOfStock}
                                        >
                                            {outOfStock ? 'Out of Stock' : cartItem ? '+ Add More' : 'Add to Cart'}
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}

                {toast && (
                    <div className={`page-toast ${toast.type === 'error' ? 'page-toast--error' : ''}`}>
                        {toast.type !== 'error' ? '✅' : '❌'} {toast.msg}
                    </div>
                )}
            </main>

            {cartOpen && (
                <CartDrawer onClose={() => setCartOpen(false)} onOrderPlaced={handleOrderPlaced} />
            )}

            <style>{`
                .grocery-variant-tabs {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 6px;
                    margin: 10px 0 4px;
                }
                .gv-tab {
                    padding: 4px 10px;
                    border-radius: 20px;
                    font-size: 0.72rem;
                    font-weight: 600;
                    cursor: pointer;
                    border: 1px solid var(--border-color);
                    background: var(--card-bg);
                    color: var(--text-color);
                    transition: all 0.18s;
                }
                .gv-tab--active {
                    background: rgba(251,191,36,0.15);
                    border-color: rgba(251,191,36,0.5);
                    color: #fbbf24;
                }
                .gv-tab--oos {
                    opacity: 0.35;
                    cursor: not-allowed;
                }
                .gv-tab:hover:not(.gv-tab--oos):not(.gv-tab--active) {
                    background: var(--border-color);
                    color: var(--text-color);
                }
            `}</style>
        </div>
    )
}
