import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../contexts/AuthContext'
import MerchantSidebar from '../../components/MerchantSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import '../../styles/dashboard.css'
import '../../styles/products.css'

const FILTERS = ['all', 'pending', 'confirmed', 'delivered', 'cancelled']
const STATUS_COLORS = {
    pending: 'status-pending',
    confirmed: 'status-confirmed',
    delivered: 'status-delivered',
    cancelled: 'status-cancelled',
}

export default function MerchantOrders() {
    const { merchantProfile } = useAuth()
    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState('all')
    const [expanded, setExpanded] = useState(null)
    const [cancelling, setCancelling] = useState(null)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 3000)
    }

    const fetchOrders = useCallback(async () => {
        if (!merchantProfile?.id) return
        setLoading(true)
        const { data, error } = await supabase
            .from('orders')
            .select(`
        id, total_amount, status, notes, created_at, updated_at,
        order_items (
          id, quantity_kg, unit_price, subtotal, product_id, grocery_variant_id,
          products ( id, name, thumbnail_url, weight_kg ),
          grocery_variants (
            id, name,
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
            // Immediate fetch then a delayed fetch to ensure triggers are finished
            await fetchOrders()
            setTimeout(fetchOrders, 1000)
        } catch (err) {
            showToast(err.message || 'Failed to cancel order', 'error')
        } finally {
            setCancelling(null)
        }
    }

    const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter)

    const formatDate = (iso) => new Date(iso).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })

    const StatusIcon = ({ status }) => {
        const icons = {
            pending: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>,
            confirmed: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>,
            delivered: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>,
            cancelled: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>,
        }
        return icons[status] || null
    }

    return (
        <div className="dashboard-layout">
            <MerchantSidebar
                activeTab="my orders"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="My Orders"
                    subtitle="Track and manage your order history"
                    onMenuClick={() => setIsSidebarOpen(true)}
                    showLive
                />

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
                        <p>No {filter !== 'all' ? filter : ''} orders found.</p>
                        {filter === 'all' && <small>Head to the <a href="/dashboard/merchant/shop" style={{ color: '#fbbf24' }}>Shop</a> to place your first order.</small>}
                    </div>
                ) : (
                    <div className="orders-list">
                        {filtered.map(order => (
                            <div key={order.id} className={`order-card ${order.status === 'cancelled' ? 'order-card--cancelled' : ''}`}>
                                <div
                                    className="order-card-header"
                                    onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                                >
                                    <div className="order-left">
                                        <div className="order-id">#{order.id.slice(0, 8).toUpperCase()}</div>
                                        <div className="order-items-preview">
                                            {order.order_items?.slice(0, 2).map(item =>
                                                item.products?.name ||
                                                (item.grocery_variants ? `${item.grocery_variants.groceries?.name} (${item.grocery_variants.name})` : 'Item')
                                            ).join(', ')}
                                            {order.order_items?.length > 2 && ` +${order.order_items.length - 2} more`}
                                        </div>
                                    </div>
                                    <div className="order-right">
                                        <div className="order-amount">₹{Number(order.total_amount).toLocaleString('en-IN')}</div>
                                        <span className={`status-badge ${STATUS_COLORS[order.status]}`}>
                                            <StatusIcon status={order.status} />
                                            {order.status}
                                        </span>
                                        <div className="order-date">{formatDate(order.created_at)}</div>
                                        <svg
                                            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                            className={`chevron ${expanded === order.id ? 'chevron--open' : ''}`}
                                        >
                                            <polyline points="6 9 12 15 18 9" />
                                        </svg>
                                    </div>
                                </div>

                                {expanded === order.id && (
                                    <div className="order-card-body">
                                        {/* Timeline */}
                                        {(() => {
                                            const STATUS_ORDER = { pending: 0, confirmed: 1, delivered: 2 }
                                            const isCancelled = order.status === 'cancelled'
                                            const activeUpTo = isCancelled ? 0 : (STATUS_ORDER[order.status] ?? 0)
                                            const steps = ['pending', 'confirmed', 'delivered']
                                            return (
                                                <div className={`order-timeline${isCancelled ? ' order-timeline--cancelled' : ''}`}>
                                                    {steps.map((s, i) => {
                                                        const isDone = i <= activeUpTo
                                                        const isDisabled = !isDone
                                                        const isOrigin = isCancelled && i === 0
                                                        let cls = 'timeline-step'
                                                        if (isDone) cls += ' done'
                                                        if (isDisabled) cls += ' disabled'
                                                        if (isOrigin) cls += ' cancelled-origin'
                                                        return (
                                                            <div key={s} className={cls}>
                                                                <div className="timeline-dot" />
                                                                <span>{s.charAt(0).toUpperCase() + s.slice(1)}</span>
                                                            </div>
                                                        )
                                                    })}
                                                    {isCancelled && (
                                                        <div className="timeline-step cancelled-step">
                                                            <div className="timeline-dot" />
                                                            <span>Cancelled</span>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })()}

                                        <div className="order-items-list">
                                            {order.order_items?.map(item => {
                                                const itemName = item.products?.name || (item.grocery_variants ? `${item.grocery_variants.groceries?.name} (${item.grocery_variants.name})` : 'Unknown Item');
                                                const itemThumb = item.products?.thumbnail_url || item.grocery_variants?.groceries?.thumbnail_url;
                                                const unitName = item.grocery_variants ? 'unit' : 'kg';

                                                return (
                                                    <div key={item.id} className="order-item-row">
                                                        {itemThumb ? (
                                                            <img src={itemThumb} alt={itemName} className="item-thumb" />
                                                        ) : (
                                                            <div className="item-thumb item-thumb--placeholder"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg></div>
                                                        )}
                                                        <div className="item-info">
                                                            <span className="item-name">{itemName}</span>
                                                            <span className="item-qty">{item.quantity_kg}{item.grocery_variants ? '' : 'kg'} × ₹{item.unit_price}/{unitName}</span>
                                                        </div>
                                                        <div className="item-subtotal">₹{Number(item.subtotal).toLocaleString('en-IN')}</div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        <div className="order-total-summary">
                                            <span>Total</span>
                                            <strong>₹{Number(order.total_amount).toLocaleString('en-IN')}</strong>
                                        </div>

                                        {(order.status === 'pending' || order.status === 'confirmed') && (
                                            <div className="order-actions">
                                                <button
                                                    className="status-action-btn status-action-btn--cancel"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        handleCancel(order.id);
                                                    }}
                                                    disabled={cancelling === order.id}
                                                >
                                                    {cancelling === order.id ? <span className="btn-spinner btn-spinner--sm" /> : '✕'} Cancel Order
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {toast && (
                    <div className={`page-toast ${toast.type === 'error' ? 'page-toast--error' : ''}`}>
                        {toast.type !== 'error' ? '✅' : '❌'} {toast.msg}
                    </div>
                )}
            </main>
        </div>
    )
}
