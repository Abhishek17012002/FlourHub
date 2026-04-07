import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useCart } from '../../contexts/CartContext'
import { useToast } from '../../contexts/ToastContext'
import MerchantSidebar from '../../components/MerchantSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import CartDrawer from '../../components/CartDrawer'
import '../../styles/dashboard.css'
import '../../styles/products.css'

export default function MerchantShop() {
    const [flourProducts, setFlourProducts] = useState([])
    const [groceries, setGroceries] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [cartOpen, setCartOpen] = useState(false)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const [activeCategory, setActiveCategory] = useState('all') // 'all', 'flour', 'groceries'
    const [selectedVariants, setSelectedVariants] = useState({}) // groceryId -> variantId
    const { showToast } = useToast()
    const { addToCart, items, itemCount } = useCart()

    const fetchProducts = useCallback(async () => {
        setLoading(true)
        // Fetch Flour Products
        const { data: flours, error: flourErr } = await supabase
            .from('products')
            .select('*')
            .eq('is_active', true)
            .order('name')

        // Fetch Groceries with variants
        const { data: grocs, error: grocErr } = await supabase
            .from('groceries')
            .select(`
                *,
                grocery_variants (*)
            `)
            .eq('is_active', true)
            .order('name')

        if (!flourErr) setFlourProducts(flours || [])
        if (!grocErr) {
            setGroceries(grocs || [])
            // Default selected variant for each grocery = first variant
            const defaults = {}
            ;(grocs || []).forEach(g => {
                if (g.grocery_variants?.length > 0) {
                    defaults[g.id] = g.grocery_variants[0].id
                }
            })
            setSelectedVariants(defaults)
        }
        setLoading(false)
    }, [])

    useEffect(() => { fetchProducts() }, [fetchProducts])

    // Realtime sync
    useEffect(() => {
        const productSub = supabase
            .channel('merchant-shop-products')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, fetchProducts)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'groceries' }, fetchProducts)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_variants' }, fetchProducts)
            .subscribe()
        return () => supabase.removeChannel(productSub)
    }, [fetchProducts])

    const handleAddToCart = (item, type, variant = null) => {
        if (type === 'flour') {
            if (item.stock_kg <= 0) return
            addToCart(item, 1)
            showToast(`${item.name} added to cart!`)
        } else {
            if (!variant || variant.stock <= 0) return
            addToCart(item, 1, variant)
            showToast(`${item.name} (${variant.name}) added to cart!`)
        }
    }

    const handleOrderPlaced = (orderId) => {
        setCartOpen(false)
        showToast(`Order #${orderId.slice(0, 8).toUpperCase()} placed successfully! 🎉`)
        fetchProducts() // refresh stock
    }

    const isFlourInCart = (id) => items.find(i => i.product_id === id)
    const isGroceryInCart = (vid) => items.find(i => i.grocery_variant_id === vid)

    // Merge and filter

    const combinedProducts = [
        ...flourProducts.map(p => ({ ...p, type: 'flour' })),
        ...groceries.map(g => ({ ...g, type: 'grocery' }))
    ]

    const filtered = combinedProducts.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase())
        if (activeCategory === 'all') return matchesSearch
        if (activeCategory === 'flour') return matchesSearch && p.type === 'flour'
        if (activeCategory === 'groceries') return matchesSearch && p.type === 'grocery'
        return matchesSearch
    })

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
                {/* Topbar */}
                <DashboardHeader
                    title="Shop"
                    subtitle="Browse and order flour products"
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

                {/* Category Filter & Search */}
                <div className="shop-controls">
                    <div className="category-tabs">
                        <button 
                            className={`cat-tab ${activeCategory === 'all' ? 'cat-tab--active' : ''}`}
                            onClick={() => setActiveCategory('all')}
                        >All Products</button>
                        <button 
                            className={`cat-tab ${activeCategory === 'flour' ? 'cat-tab--active' : ''}`}
                            onClick={() => setActiveCategory('flour')}
                        >Flour Products</button>
                        <button 
                            className={`cat-tab ${activeCategory === 'groceries' ? 'cat-tab--active' : ''}`}
                            onClick={() => setActiveCategory('groceries')}
                        >Premium Groceries</button>
                    </div>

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
                </div>

                {/* Products */}
                {loading ? (
                    <div className="table-loading"><div className="spinner" /><p>Loading products...</p></div>
                ) : filtered.length === 0 ? (
                    <div className="table-empty">
                        <div className="empty-icon">🌾</div>
                        <p>{search ? 'No products match your search.' : 'No products available yet.'}</p>
                    </div>
                ) : (
                    <div className="product-grid">
                        {filtered.map(item => {
                            if (item.type === 'flour') {
                                const cartItem = isFlourInCart(item.id)
                                const outOfStock = item.stock_kg <= 0
                                const lowStock = item.stock_kg > 0 && item.stock_kg < 10

                                return (
                                    <div key={item.id} className={`product-card ${outOfStock ? 'product-card--oos' : ''}`}>
                                        <div className="product-thumb-wrap">
                                            {item.thumbnail_url ? <img src={item.thumbnail_url} alt={item.name} className="product-thumb" /> : (
                                                <div className="product-thumb product-thumb--placeholder">🌾</div>
                                            )}
                                            {/* Harvest Badges (Mobile only via CSS) */}
                                            <div className="har-badge-mobile">Organic</div>
                                            {outOfStock && <div className="out-of-stock-overlay">{item.type === 'flour' ? 'Harvest Depleted' : 'Out of Stock'}</div>}
                                            {lowStock && !outOfStock && <div className="low-stock-chip">⚠️ Low Stock</div>}
                                            {cartItem && <div className="in-cart-chip">✓ In cart ({cartItem.quantity_kg}kg)</div>}
                                        </div>
                                        <div className="product-card-body">
                                            {/* Mobile-only Header Row (Price/Title same level) */}
                                            <div className="product-header-mobile">
                                                <h3 className="product-name">{item.name}</h3>
                                                <div className="product-price--mobile">
                                                    <span className="price-main">{formatPrice(item.price)}</span>
                                                    <span className="price-unit">/kg</span>
                                                </div>
                                            </div>

                                            {/* Desktop-only elements */}
                                            <h3 className="product-name product-name--desktop">{item.name}</h3>
                                            <div className="product-meta product-meta--desktop">
                                                <div className="product-price">
                                                    <span className="price-main">{formatPrice(item.price)}</span>
                                                    <span className="price-unit">/kg</span>
                                                </div>
                                                <div className="product-weight-badge">{item.weight_kg}kg pack</div>
                                            </div>

                                            <p className="product-desc-mobile">{item.description || 'Pure, stone-ground, and nutrient rich.'}</p>

                                            {/* Stock Status */}
                                            <div className="product-stock product-stock--desktop">{outOfStock ? 'Out of stock' : `${item.stock_kg}kg available`}</div>
                                            <div className="product-stock--mobile">
                                                <div className={`har-dot ${outOfStock ? 'har-dot--oos' : ''}`} />
                                                <span>{outOfStock ? 'Out of Stock' : 'IN STOCK'}</span>
                                            </div>

                                            <button 
                                                className={`product-add-btn ${outOfStock ? 'product-add-btn--disabled' : ''}`}
                                                onClick={() => handleAddToCart(item, 'flour')}
                                                disabled={outOfStock}
                                            >
                                                <svg className="btn-cart-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                                                </svg>
                                                Add to Cart
                                            </button>
                                        </div>
                                    </div>
                                )
                            } else {
                                // Grocery with variants
                                const variants = item.grocery_variants || []
                                const selVarId = selectedVariants[item.id] || variants[0]?.id
                                const variant = variants.find(v => v.id === selVarId) || variants[0]
                                const cartItem = variant ? isGroceryInCart(variant.id) : null
                                const outOfStock = !variant || variant.stock <= 0
                                const lowStock = variant && variant.stock > 0 && variant.stock < 10

                                return (
                                    <div key={item.id} className={`product-card ${outOfStock ? 'product-card--oos' : ''}`}>
                                        <div className="product-thumb-wrap">
                                            {item.thumbnail_url ? <img src={item.thumbnail_url} alt={item.name} className="product-thumb" /> : (
                                                <div className="product-thumb product-thumb--placeholder">📦</div>
                                            )}
                                            {/* Harvest Badges (Mobile only) */}
                                            <div className="har-badge-mobile">Popular</div>
                                            {outOfStock && <div className="out-of-stock-overlay">Out of Stock</div>}
                                            {lowStock && !outOfStock && <div className="low-stock-chip">⚠️ Low Stock</div>}
                                            {cartItem && <div className="in-cart-chip">✓ In cart ({cartItem.quantity_kg})</div>}
                                        </div>
                                        <div className="product-card-body">
                                            {/* Mobile-only Header Row */}
                                            <div className="product-header-mobile">
                                                <h3 className="product-name">{item.name}</h3>
                                                <div className="product-price--mobile">
                                                    <span className="price-main">{variant ? formatPrice(variant.selling_price) : '—'}</span>
                                                    <span className="price-unit">/{variant?.unit || 'unit'}</span>
                                                </div>
                                            </div>

                                            {/* Desktop-only elements */}
                                            <h3 className="product-name product-name--desktop">{item.name}</h3>
                                            <div className="product-meta product-meta--desktop">
                                                <div className="product-price">
                                                    <span className="price-main">{variant ? formatPrice(variant.selling_price) : '—'}</span>
                                                    <span className="price-unit">/{variant?.unit || 'unit'}</span>
                                                </div>
                                                {variant && <div className="product-weight-badge">{variant.name}</div>}
                                            </div>

                                            <p className="product-desc-mobile">{item.description || 'Quality ingredients for your kitchen.'}</p>

                                            {/* Variant selector (Visible on both, but shifted on mobile) */}
                                            {variants.length > 1 && (
                                                <div className="grocery-variant-tabs">
                                                    {variants.map(v => (
                                                        <button 
                                                            key={v.id}
                                                            className={`gv-tab ${selVarId === v.id ? 'gv-tab--active' : ''} ${v.stock <= 0 ? 'gv-tab--oos' : ''}`}
                                                            onClick={() => setSelectedVariants(prev => ({ ...prev, [item.id]: v.id }))}
                                                        >{v.name}</button>
                                                    ))}
                                                </div>
                                            )}

                                            {/* Stock Status */}
                                            <div className="product-stock product-stock--desktop">{outOfStock ? 'Out of stock' : `${variant.stock} available`}</div>
                                            <div className="product-stock--mobile">
                                                <div className={`har-dot ${outOfStock ? 'har-dot--oos' : ''}`} />
                                                <span>{outOfStock ? 'Out of Stock' : 'IN STOCK'}</span>
                                            </div>

                                            <button 
                                                className={`product-add-btn ${outOfStock ? 'product-add-btn--disabled' : ''}`}
                                                onClick={() => handleAddToCart(item, 'grocery', variant)}
                                                disabled={outOfStock}
                                            >
                                                <svg className="btn-cart-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                                                </svg>
                                                Add to Cart
                                            </button>
                                        </div>
                                    </div>
                                )
                            }
                        })}
                    </div>
                )}

            </main>

            {cartOpen && (
                <CartDrawer onClose={() => setCartOpen(false)} onOrderPlaced={handleOrderPlaced} />
            )}
        </div>
    )
}
