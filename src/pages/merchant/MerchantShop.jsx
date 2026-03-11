import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useCart } from '../../contexts/CartContext'
import MerchantSidebar from '../../components/MerchantSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import CartDrawer from '../../components/CartDrawer'
import '../../styles/dashboard.css'
import '../../styles/products.css'

export default function MerchantShop() {
    const [products, setProducts] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [cartOpen, setCartOpen] = useState(false)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const { addToCart, items, itemCount } = useCart()

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 2500)
    }

    const fetchProducts = useCallback(async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('products')
            .select('*')
            .eq('is_active', true)
            .order('name')
        if (!error) setProducts(data || [])
        setLoading(false)
    }, [])

    useEffect(() => { fetchProducts() }, [fetchProducts])

    // Realtime: product stock/price changes
    useEffect(() => {
        const ch = supabase
            .channel('merchant-shop-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, fetchProducts)
            .subscribe()
        return () => supabase.removeChannel(ch)
    }, [fetchProducts])

    const handleAddToCart = (product) => {
        if (product.stock_kg <= 0) return
        addToCart(product, 1)
        showToast(`${product.name} added to cart!`)
    }

    const handleOrderPlaced = (orderId) => {
        setCartOpen(false)
        showToast(`Order #${orderId.slice(0, 8).toUpperCase()} placed successfully! 🎉`)
        fetchProducts() // refresh stock
    }

    const inCart = (productId) => items.find(i => i.product_id === productId)

    const filtered = products.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase())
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

                {/* Search */}
                <div className="search-bar">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search flour products..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    {search && <button onClick={() => setSearch('')} className="search-clear">×</button>}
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
                        {filtered.map(product => {
                            const cartItem = inCart(product.id)
                            const outOfStock = product.stock_kg <= 0
                            const lowStock = product.stock_kg > 0 && product.stock_kg < 10

                            return (
                                <div
                                    key={product.id}
                                    className={`product-card ${outOfStock ? 'product-card--oos' : ''}`}
                                >
                                    {/* Thumbnail */}
                                    <div className="product-thumb-wrap">
                                        {product.thumbnail_url ? (
                                            <img src={product.thumbnail_url} alt={product.name} className="product-thumb" loading="lazy" />
                                        ) : (
                                            <div className="product-thumb product-thumb--placeholder">
                                                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                                    <path d="M12 2 C8 2 4 6 4 10 C4 14 8 18 12 22 C16 18 20 14 20 10 C20 6 16 2 12 2z" />
                                                    <path d="M12 6 C12 6 8 9 8 12 C8 15 10 16 12 16 C14 16 16 15 16 12 C16 9 12 6 12 6z" />
                                                </svg>
                                            </div>
                                        )}
                                        {outOfStock && <div className="out-of-stock-overlay">Out of Stock</div>}
                                        {lowStock && !outOfStock && (
                                            <div className="low-stock-chip">⚠️ Only {product.stock_kg}kg left</div>
                                        )}
                                        {cartItem && (
                                            <div className="in-cart-chip">✓ In cart ({cartItem.quantity_kg}kg)</div>
                                        )}
                                    </div>

                                    {/* Info */}
                                    <div className="product-card-body">
                                        <h3 className="product-name">{product.name}</h3>
                                        {product.description && (
                                            <p className="product-desc">{product.description}</p>
                                        )}
                                        <div className="product-meta">
                                            <div className="product-price">
                                                <span className="price-main">{formatPrice(product.price)}</span>
                                                <span className="price-unit">/kg</span>
                                            </div>
                                            <div className="product-weight-badge">{product.weight_kg}kg pack</div>
                                        </div>
                                        <div className="product-stock">
                                            <div className="stock-row">
                                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <path d="M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" />
                                                    <path d="M16 3H8a2 2 0 00-2 2v2h12V5a2 2 0 00-2-2z" />
                                                </svg>
                                                <span className={lowStock ? 'stock-low' : ''}>
                                                    {outOfStock ? 'Out of stock' : `${product.stock_kg}kg available`}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            className={`product-add-btn ${outOfStock ? 'product-add-btn--disabled' : ''} ${cartItem ? 'product-add-btn--added' : ''}`}
                                            onClick={() => handleAddToCart(product)}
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
        </div>
    )
}
