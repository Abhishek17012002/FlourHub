import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useCart } from '../../contexts/CartContext'
import MerchantSidebar from '../../components/MerchantSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import '../../styles/dashboard.css'
import '../../styles/products.css'
import '../../styles/merchant-orders-upgrade.css'

const FILTERS = ['all', 'pending', 'confirmed', 'delivered', 'cancelled']
const STATUS_COLORS = {
    pending: 'status-pending',
    confirmed: 'status-confirmed',
    delivered: 'status-delivered',
    cancelled: 'status-cancelled',
}

const STATUS_PROGRESS = {
    pending: 'mini-fill--pending',
    confirmed: 'mini-fill--confirmed',
    delivered: 'mini-fill--delivered',
    cancelled: '',
}

const formatDate = (iso) => {
    if (!iso) return ''
    return new Date(iso).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    })
}

const formatTime = (iso) => {
    if (!iso) return ''
    return new Date(iso).toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit', hour12: true
    }).toLowerCase()
}

const estimateDelivery = (iso) => {
    if (!iso) return ''
    const d = new Date(iso)
    d.setMinutes(d.getMinutes() + 45) // Roughly 45 mins
    return d.toLocaleTimeString('en-IN', {
        hour: '2-digit', minute: '2-digit', hour12: true
    }).toLowerCase()
}

const StatusIcon = ({ status }) => {
    switch (status) {
        case 'pending':
            return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
        case 'confirmed':
            return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
        case 'delivered':
            return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>
        case 'cancelled':
            return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
        default:
            return null
    }
}

export default function MerchantOrders() {
    const navigate = useNavigate()
    const { merchantProfile } = useAuth()
    const { addToCart } = useCart()
    const { showToast } = useToast()

    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [expanded, setExpanded] = useState(null)
    const [cancelling, setCancelling] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const fetchOrders = useCallback(async () => {
        if (!merchantProfile?.id) return
        setLoading(true)
        const { data, error } = await supabase
            .from('orders')
            .select(`
        id, total_amount, status, notes, created_at, updated_at,
        order_items (
          id, quantity_kg, unit_price, subtotal, product_id, grocery_variant_id,
          products ( id, name, thumbnail_url, weight_kg, stock_kg ),
          grocery_variants (
            id, name, stock, selling_price,
            groceries ( id, name, thumbnail_url )
          )
        )
      `)
            .eq('merchant_id', merchantProfile.id)
            .order('created_at', { ascending: false })

        if (!error) setOrders(data || [])
        setLoading(false)
    }, [merchantProfile?.id])

    useEffect(() => { fetchOrders() }, [fetchOrders])

    // Realtime: own orders
    useEffect(() => {
        if (!merchantProfile?.id) return
        const ch = supabase
            .channel(`merchant-orders-${merchantProfile.id}`)
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'orders', filter: `merchant_id=eq.${merchantProfile.id}` },
                fetchOrders
            )
            .subscribe()
        return () => supabase.removeChannel(ch)
    }, [merchantProfile?.id, fetchOrders])

    const handleCancel = async (orderId) => {
        setCancelling(orderId)
        try {
            const { error } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', orderId)
            if (error) throw error
            showToast('Order cancelled successfully.')
            await fetchOrders()
        } catch (err) {
            showToast(err.message || 'Failed to cancel order', 'error')
        } finally {
            setCancelling(null)
        }
    }

    const handleBuyAgain = (order) => {
        let addedCount = 0
        order.order_items?.forEach(item => {
            const product = item.products || item.grocery_variants?.groceries
            const variant = item.grocery_variants
            
            if (product) {
                addToCart(product, item.quantity_kg, variant)
                addedCount++
            }
        })
        
        if (addedCount > 0) {
            showToast(`${addedCount} items added to your cart for restocking!`)
            // Optional: trigger cart drawer open if possible, but context doesn't expose that easily yet
        }
    }

    /* --- Stats & search derived state --- */
    const stats = useMemo(() => {
        const total = orders.length
        const active = orders.filter(o => o.status === 'pending' || o.status === 'confirmed').length
        const totalSpent = orders.reduce((sum, o) => sum + (o.status !== 'cancelled' ? Number(o.total_amount) : 0), 0)
        return { total, active, totalSpent }
    }, [orders])

    const filtered = useMemo(() => {
        let list = filter === 'all' ? orders : orders.filter(o => o.status === filter)
        
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase()
            list = list.filter(o => {
                const idMatch = o.id.toLowerCase().includes(q)
                const itemMatch = o.order_items?.some(item => {
                    const name = item.products?.name || item.grocery_variants?.groceries?.name || ''
                    return name.toLowerCase().includes(q)
                })
                return idMatch || itemMatch
            })
        }
        return list
    }, [orders, filter, searchQuery])


    return (
        <div className="dashboard-layout">
            <MerchantSidebar
                activeTab="my orders"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Orders Dashboard"
                    subtitle="Manage your inventory restocking and shipment tracking"
                    onMenuClick={() => setIsSidebarOpen(true)}
                    showLive
                />

                <div className="orders-dashboard-header">
                    {/* Stats Bar */}
                    <div className="orders-stats-bar">
                        <div className="stat-card">
                            <div className="stat-icon stat-icon--blue">📦</div>
                            <div className="stat-info">
                                <span className="stat-label">Total Orders</span>
                                <span className="stat-value">{stats.total}</span>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon stat-icon--amber">🚚</div>
                            <div className="stat-info">
                                <span className="stat-label">Active Now</span>
                                <span className="stat-value">{stats.active}</span>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon stat-icon--green">💰</div>
                            <div className="stat-info">
                                <span className="stat-label">Total Spent</span>
                                <span className="stat-value">₹{stats.totalSpent.toLocaleString('en-IN')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Search Bar */}
                    <div className="orders-search-wrap">
                        <div className="premium-search-container">
                            <div className="search-input-group">
                                <svg className="search-icon-premium" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg>
                                <input
                                    type="text"
                                    placeholder="Search by Order ID or Product..."
                                    className="premium-search-input"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                                {searchQuery && (
                                    <button 
                                        className="search-clear-btn" 
                                        onClick={() => setSearchQuery('')}
                                        title="Clear search"
                                    >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                    </button>
                                )}
                            </div>
                            <div className="search-meta">
                                <span className={`search-badge ${searchQuery ? 'is-searching' : ''}`}>
                                    {searchQuery ? `${filtered.length} results found` : `${orders.length} total orders`}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Filter Chips */}
                <div className="filter-chips">
                    {FILTERS.map(f => (
                        <button
                            key={f}
                            className={`filter-chip ${filter === f ? 'filter-chip--active' : ''}`}
                            onClick={() => setFilter(f)}
                        >
                            {f.charAt(0).toUpperCase() + f.slice(1)}
                            <span className="chip-count">
                                {f === 'all' ? orders.length : orders.filter(o => o.status === f).length}
                            </span>
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="table-loading"><div className="spinner" /><p>Loading your orders...</p></div>
                ) : filtered.length === 0 ? (
                    <div className="table-empty">
                        <div className="empty-icon">🛍️</div>
                        <p>{searchQuery ? 'No orders match your search' : `No ${filter !== 'all' ? filter : ''} orders found.`}</p>
                        {!searchQuery && filter === 'all' && <small>Head to the <a href="/dashboard/merchant/shop" style={{ color: '#fbbf24' }}>Shop</a> to place your first order.</small>}
                    </div>
                ) : (
                    <div className="orders-list">
                        {filtered.map(order => (
                            <div key={order.id} className={`order-card ${order.status === 'cancelled' ? 'order-card--cancelled' : ''}`}>
                                <div
                                    className="order-card-header"
                                    onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                                >
                                    <div className="order-left" style={{ flex: 1 }}>
                                        <div className="order-id-group">
                                            <span className="order-id">#{order.id.slice(0, 8).toUpperCase()}</span>
                                            <span className="order-time-label">{formatDate(order.created_at)}</span>
                                        </div>
                                        <div className="order-items-preview">
                                            {order.order_items?.slice(0, 2).map(item =>
                                                item.products?.name ||
                                                (item.grocery_variants ? `${item.grocery_variants.groceries?.name} (${item.grocery_variants.name})` : 'Item')
                                            ).join(', ')}
                                            {order.order_items?.length > 2 && ` +${order.order_items.length - 2} more`}
                                        </div>
                                        {/* Mini progress bar on collapsed card */}
                                        {order.status !== 'cancelled' && (
                                            <div className="card-mini-progress">
                                                <div className={`mini-progress-fill ${STATUS_PROGRESS[order.status]}`} />
                                            </div>
                                        )}
                                    </div>
                                    <div className="order-right">
                                        <div className="order-price-group">
                                            <span className="order-amount">₹{Number(order.total_amount).toLocaleString('en-IN')}</span>
                                        </div>
                                        <span className={`status-badge status-badge--modern ${STATUS_COLORS[order.status]}`}>
                                            <StatusIcon status={order.status} />
                                            {order.status}
                                        </span>
                                        <svg
                                            width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                                            className={`chevron ${expanded === order.id ? 'chevron--open' : ''}`}
                                        >
                                            <polyline points="6 9 12 15 18 9" />
                                        </svg>
                                    </div>
                                </div>

                                {expanded === order.id && (
                                    <div className="order-card-body premium-body">
                                        {(() => {
                                            const STATUS_INDEX_LOC = { pending: 0, confirmed: 1, delivered: 2, cancelled: 3 }
                                            const isCancelled = order.status === 'cancelled'
                                            const isDelivered = order.status === 'delivered'
                                            const activeIndex = isCancelled ? 2 : (STATUS_INDEX_LOC[order.status] ?? 0)
                                            // More robust: if status is cancelled, we still want to show it on the tracker if it reached a certain point.
                                            // But for simplicity in this view, we'll mark steps as done if their index < current index.

                                            return (
                                                <>
                                                    {/* Premium Progress Tracker */}
                                                    <div className="premium-tracker-wrap">
                                                        <div className="premium-tracker-header">
                                                            <span className="tracker-status-text">
                                                                {isCancelled ? 'Order Cancelled' : (
                                                                    order.status === 'pending' ? 'Preparing your order' :
                                                                    order.status === 'confirmed' ? 'Order is on its way' :
                                                                    'Delivered successfully'
                                                                )}
                                                            </span>
                                                            {!isCancelled && !isDelivered && (
                                                                <span className="tracker-eta">Est. Delivery: 35-45 mins</span>
                                                            )}
                                                        </div>

                                                        <div className={`premium-progress-bar ${isCancelled ? 'is-cancelled' : ''}`}>
                                                            <div className={`progress-line-container ${isCancelled ? 'line-container--dashed' : ''}`}>
                                                                <div className="progress-bg-line" />
                                                                {!isCancelled && (
                                                                    <div 
                                                                        className="progress-fill-line" 
                                                                        style={{ width: `${activeIndex === 0 ? 0 : activeIndex === 1 ? 50 : 100}%` }} 
                                                                    />
                                                                )}
                                                            </div>
                                                            
                                                            {['pending', 'confirmed', isCancelled ? 'cancelled' : 'delivered'].map((s, i) => {
                                                                const isDone = isCancelled ? (s === 'pending' || s === 'cancelled') : (i <= activeIndex)
                                                                const isActive = s === order.status
                                                                let stepCls = `premium-step premium-step--${s}`
                                                                if (isDone) stepCls += ' is-done'
                                                                if (isActive) stepCls += ' is-active'
                                                                
                                                                const sMeta = {
                                                                    pending: { label: 'Pending', icon: '📦' },
                                                                    confirmed: { label: 'Confirmed', icon: '🚚' },
                                                                    delivered: { label: 'Delivered', icon: '✅' },
                                                                    cancelled: { label: 'Cancelled', icon: '❌' }
                                                                }[s]

                                                                let timeLabel = ''
                                                                if (s === 'pending') timeLabel = formatTime(order.created_at)
                                                                else if (isDone && (s === 'confirmed' || s === 'delivered' || s === 'cancelled')) timeLabel = formatTime(order.updated_at)
                                                                else if (!isDone && isActive) timeLabel = 'Active'

                                                                return (
                                                                    <div key={s} className={stepCls}>
                                                                        <div className="step-point">
                                                                            {isDone ? (
                                                                                s === 'cancelled' ? (
                                                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                                                                                        <line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>
                                                                                    </svg>
                                                                                ) : (
                                                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4">
                                                                                        <polyline points="20 6 9 17 4 12" />
                                                                                    </svg>
                                                                                )
                                                                            ) : <div className="step-dot-inner" />}
                                                                        </div>
                                                                        <span className="step-label">{sMeta.label}</span>
                                                                        {timeLabel && <span className="step-time">{timeLabel}</span>}
                                                                    </div>
                                                                )
                                                            })}
                                                        </div>
                                                    </div>

                                                    <div className="premium-order-content">
                                                        <div className="order-items-list split-into-rows">
                                                            {order.order_items?.map(item => {
                                                                const itemName = item.products?.name || (item.grocery_variants ? `${item.grocery_variants.groceries?.name} (${item.grocery_variants.name})` : 'Unknown Item');
                                                                const itemThumb = item.products?.thumbnail_url || item.grocery_variants?.groceries?.thumbnail_url;
                                                                const unitName = item.grocery_variants ? 'unit' : 'kg';

                                                                return (
                                                                    <div key={item.id} className="item-row--premium">
                                                                        <div className="item-row-main">
                                                                            <div className="item-img-container">
                                                                                {itemThumb ? (
                                                                                    <img src={itemThumb} alt={itemName} className="item-img--rounded" />
                                                                                ) : (
                                                                                    <div className="item-img-placeholder"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg></div>
                                                                                )}
                                                                            </div>
                                                                            <div className="item-text-info">
                                                                                <span className="item-name--bold">{itemName}</span>
                                                                                <span className="item-meta--soft">{item.quantity_kg}{item.grocery_variants ? '' : 'kg'} × ₹{item.unit_price}/{unitName}</span>
                                                                            </div>
                                                                        </div>
                                                                        <div className="item-row-price">₹{Number(item.subtotal).toLocaleString('en-IN')}</div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>

                                                        <div className="premium-total-bar">
                                                            <span className="total-label--bold">Total</span>
                                                            <span className="total-value--premium">₹{Number(order.total_amount).toLocaleString('en-IN')}</span>
                                                        </div>

                                                        <div className="premium-action-hub">
                                                            {(order.status === 'pending' || order.status === 'confirmed') && (
                                                                <button
                                                                    className="action-btn--cancel-premium"
                                                                    onClick={(e) => {
                                                                        e.preventDefault();
                                                                        e.stopPropagation();
                                                                        handleCancel(order.id);
                                                                    }}
                                                                    disabled={cancelling === order.id}
                                                                >
                                                                    {cancelling === order.id ? <span className="btn-spinner btn-spinner--sm" /> : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>}
                                                                    Cancel Order
                                                                </button>
                                                            )}

                                                            <button
                                                                className="action-btn--track-pill"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    navigate(`/dashboard/merchant/orders/${order.id}`);
                                                                }}
                                                            >
                                                                Detail Tracking →
                                                            </button>
                                                            
                                                            {(order.status === 'delivered' || order.status === 'cancelled') && (
                                                                <button
                                                                    className="action-btn--buy-pill"
                                                                    onClick={(e) => {
                                                                        e.preventDefault();
                                                                        e.stopPropagation();
                                                                        handleBuyAgain(order);
                                                                    }}
                                                                >
                                                                    Buy Again
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </>
                                            )
                                        })()}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}


            </main>
        </div>
    )
}
