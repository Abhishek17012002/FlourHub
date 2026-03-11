import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import { logAdminAction } from '../../lib/activityLogger'
import '../../styles/dashboard.css'
import '../../styles/products.css'

const STATUS_OPTIONS = ['all', 'pending', 'confirmed', 'delivered', 'cancelled']
const STATUS_COLORS = {
    pending: 'status-pending',
    confirmed: 'status-confirmed',
    delivered: 'status-delivered',
    cancelled: 'status-cancelled',
}

export default function AdminOrders() {
    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState('all')
    const [expanded, setExpanded] = useState(null)
    const [updatingId, setUpdatingId] = useState(null)
    const [toast, setToast] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 3000)
    }

    const printOrder = (order) => {
        const merchant = order.merchants || {}
        const user = merchant.users || {}
        const items = order.order_items || []
        const statusColors = {
            pending: '#f59e0b', confirmed: '#3b82f6', delivered: '#22c55e', cancelled: '#ef4444'
        }
        const statusColor = statusColors[order.status] || '#888'
        const formatDate = (iso) => new Date(iso).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
        const itemRows = items.map(item => {
            const itemName = item.products?.name || (item.grocery_variants ? `${item.grocery_variants.groceries?.name} (${item.grocery_variants.name})` : 'Unknown Item');
            const qtyLabel = item.grocery_variants ? item.quantity_kg : `${item.quantity_kg} kg`;
            const unitLabel = item.grocery_variants ? 'unit' : 'kg';

            return `
            <tr>
                <td>${itemName}</td>
                <td style="text-align:center">${qtyLabel}</td>
                <td style="text-align:right">₹${Number(item.unit_price).toLocaleString('en-IN')}/${unitLabel}</td>
                <td style="text-align:right">₹${Number(item.subtotal).toLocaleString('en-IN')}</td>
            </tr>`
        }).join('')
        const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Order Receipt — #${order.id.slice(0, 8).toUpperCase()}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; background: #fff; padding: 32px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #f0f0f0; }
    .brand { font-size: 22px; font-weight: 800; color: #f59e0b; letter-spacing: -0.5px; }
    .brand span { color: #1a1a2e; }
    .receipt-label { font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 3px; }
    .meta { text-align: right; }
    .order-id { font-size: 15px; font-weight: 700; color: #1a1a2e; }
    .order-date { font-size: 11px; color: #888; margin-top: 3px; }
    .status-badge { display: inline-block; padding: 2px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-color); background: ${statusColor}; margin-top: 5px; }
    .section-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #aaa; margin: 20px 0 8px; }
    .info-grid { border: 1px solid #eee; border-radius: 8px; overflow: hidden; margin-bottom: 4px; }
    .info-row { display: flex; border-bottom: 1px solid #f0f0f0; }
    .info-row:last-child { border-bottom: none; }
    .info-label { width: 110px; padding: 8px 12px; font-size: 11px; color: #999; font-weight: 600; background: #fafafa; flex-shrink: 0; }
    .info-value { padding: 8px 12px; font-size: 12px; color: #1a1a2e; font-weight: 500; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    thead tr { background: #fafafa; }
    th { padding: 9px 10px; text-align: left; font-size: 11px; color: #999; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 1px solid #eee; }
    td { padding: 9px 10px; border-bottom: 1px solid #f5f5f5; color: #1a1a2e; vertical-align: middle; }
    tbody tr:last-child td { border-bottom: none; }
    .total-row { margin-top: 12px; padding: 12px 10px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; }
    .total-label { font-size: 13px; font-weight: 700; color: #1a1a2e; }
    .total-amount { font-size: 18px; font-weight: 800; color: #f59e0b; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #eee; font-size: 10px; color: #bbb; text-align: center; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Flour<span>Hub</span></div>
      <div class="receipt-label">Order Receipt</div>
    </div>
    <div class="meta">
      <div class="order-id">#${order.id.slice(0, 8).toUpperCase()}</div>
      <div class="order-date">${formatDate(order.created_at)}</div>
      <div><span class="status-badge">${order.status}</span></div>
    </div>
  </div>

  <div class="section-title">Delivery Information</div>
  <div class="info-grid">
    <div class="info-row"><div class="info-label">Merchant</div><div class="info-value">${user.full_name || '—'}</div></div>
    <div class="info-row"><div class="info-label">Shop Name</div><div class="info-value">${merchant.shop_name || '—'}</div></div>
    <div class="info-row"><div class="info-label">Address</div><div class="info-value">${merchant.shop_address || '—'}</div></div>
    <div class="info-row"><div class="info-label">Phone</div><div class="info-value">${user.phone || '—'}</div></div>
  </div>

  <div class="section-title">Ordered Products</div>
  <table>
    <thead><tr><th>Product</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Subtotal</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>

  <div class="total-row">
    <span class="total-label">Order Total</span>
    <span class="total-amount">₹${Number(order.total_amount).toLocaleString('en-IN')}</span>
  </div>

  <div class="footer">Printed from FlourHub Admin Panel &nbsp;·&nbsp; ${new Date().toLocaleString('en-IN')}</div>

  <script>window.onload = function(){ window.print(); window.close(); }<\/script>
</body>
</html>`
        const win = window.open('', '_blank', 'width=720,height=900,menubar=no,toolbar=no,scrollbars=yes')
        if (!win) { showToast('Allow popups to print.', 'error'); return }
        win.document.write(html)
        win.document.close()
    }

    const fetchOrders = useCallback(async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('orders')
            .select(`
        id, total_amount, status, notes, created_at, updated_at,
        merchants (
          shop_name, shop_address,
          users ( full_name, phone )
        ),
        order_items (
          id, quantity_kg, unit_price, subtotal, product_id, grocery_variant_id,
          products ( id, name, thumbnail_url ),
          grocery_variants (
            id, name,
            groceries ( id, name, thumbnail_url )
          )
        )
      `)
            .order('created_at', { ascending: false })

        if (!error) setOrders(data || [])
        setLoading(false)
    }, [])

    useEffect(() => { fetchOrders() }, [fetchOrders])

    // Realtime
    useEffect(() => {
        const ch = supabase
            .channel('admin-orders-realtime')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, fetchOrders)
            .subscribe()
        return () => supabase.removeChannel(ch)
    }, [fetchOrders])

    const updateStatus = async (orderId, status) => {
        setUpdatingId(orderId)
        const { error } = await supabase.from('orders').update({ status }).eq('id', orderId)
        setUpdatingId(null)
        if (error) { showToast(error.message, 'error'); return }

        const orderIdShort = orderId.slice(0, 8).toUpperCase()
        await logAdminAction('Order Status Change', `Marked Order #${orderIdShort} as ${status}`)

        showToast(`Order marked as ${status}`)
        fetchOrders()
    }

    const filteredOrders = filter === 'all' ? orders : orders.filter(o => o.status === filter)

    const formatDate = (iso) => new Date(iso).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })

    const todayOrders = orders.filter(o => {
        const d = new Date(o.created_at)
        const now = new Date()
        return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    })

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="orders"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Orders"
                    subtitle="Real-time merchant order management"
                    onMenuClick={() => setIsSidebarOpen(true)}
                    showLive
                />

                {/* Stats */}
                <div className="stats-grid">
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--blue">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" /><rect x="9" y="3" width="6" height="4" rx="1" />
                            </svg>
                        </div>
                        <div><div className="stat-num">{orders.length}</div><div className="stat-label">Total Orders</div></div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--amber">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                            </svg>
                        </div>
                        <div><div className="stat-num">{orders.filter(o => o.status === 'pending').length}</div><div className="stat-label">Pending</div></div>
                    </div>
                    <div className="stat-card">
                        <div className="stat-icon stat-icon--green">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                            </svg>
                        </div>
                        <div><div className="stat-num">{todayOrders.length}</div><div className="stat-label">Today</div></div>
                    </div>
                </div>

                {/* Filter chips */}
                <div className="filter-chips">
                    {STATUS_OPTIONS.map(s => (
                        <button
                            key={s}
                            className={`filter-chip ${filter === s ? 'filter-chip--active' : ''}`}
                            onClick={() => setFilter(s)}
                        >
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                            <span className="chip-count">
                                {s === 'all' ? orders.length : orders.filter(o => o.status === s).length}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Orders List */}
                {loading ? (
                    <div className="table-loading"><div className="spinner" /><p>Loading orders...</p></div>
                ) : filteredOrders.length === 0 ? (
                    <div className="table-empty">
                        <div className="empty-icon">📋</div>
                        <p>No {filter !== 'all' ? filter : ''} orders found.</p>
                    </div>
                ) : (
                    <div className="orders-list">
                        {filteredOrders.map(order => (
                            <div key={order.id} className="order-card">
                                <div
                                    className="order-card-header"
                                    onClick={() => setExpanded(expanded === order.id ? null : order.id)}
                                >
                                    <div className="order-left">
                                        <div className="order-id">#{order.id.slice(0, 8).toUpperCase()}</div>
                                        <div className="order-merchant">
                                            <span className="merchant-name">{order.merchants?.shop_name}</span>
                                            <span className="merchant-owner">{order.merchants?.users?.full_name} · {order.merchants?.users?.phone}</span>
                                        </div>
                                    </div>
                                    <div className="order-right">
                                        <div className="order-amount">₹{Number(order.total_amount).toLocaleString('en-IN')}</div>
                                        <span className={`status-badge ${STATUS_COLORS[order.status]}`}>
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
                                        <div className="order-card-body-toolbar">
                                            <button className="print-order-btn" onClick={(e) => { e.stopPropagation(); printOrder(order) }}>
                                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></svg>
                                                Print Receipt
                                            </button>
                                        </div>

                                        {/* ── Merchant Delivery Info ── */}
                                        <div className="order-detail-section">
                                            <div className="order-detail-section-title">
                                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
                                                Delivery Information
                                            </div>
                                            <div className="merchant-info-grid">
                                                <div className="merchant-info-row">
                                                    <span className="merchant-info-label">Merchant</span>
                                                    <span className="merchant-info-value">{order.merchants?.users?.full_name || '—'}</span>
                                                </div>
                                                <div className="merchant-info-row">
                                                    <span className="merchant-info-label">Shop Name</span>
                                                    <span className="merchant-info-value">{order.merchants?.shop_name || '—'}</span>
                                                </div>
                                                <div className="merchant-info-row">
                                                    <span className="merchant-info-label">Address</span>
                                                    <span className="merchant-info-value">{order.merchants?.shop_address || '—'}</span>
                                                </div>
                                                <div className="merchant-info-row">
                                                    <span className="merchant-info-label">Phone</span>
                                                    <span className="merchant-info-value">{order.merchants?.users?.phone || '—'}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* ── Ordered Products ── */}
                                        <div className="order-detail-section">
                                            <div className="order-detail-section-title">
                                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 01-8 0" /></svg>
                                                Ordered Products
                                            </div>
                                            <div className="order-items-list">
                                                {order.order_items?.map(item => {
                                                    const itemName = item.products?.name || (item.grocery_variants ? `${item.grocery_variants.groceries?.name} (${item.grocery_variants.name})` : 'Unknown Item');
                                                    const itemThumb = item.products?.thumbnail_url || item.grocery_variants?.groceries?.thumbnail_url;
                                                    const unitName = item.grocery_variants ? 'unit' : 'kg';

                                                    return (
                                                        <div key={item.id} className="order-item-row">
                                                            {itemThumb
                                                                ? <img src={itemThumb} alt={itemName} className="item-thumb" />
                                                                : <div className="item-thumb item-thumb--placeholder"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg></div>
                                                            }
                                                            <div className="item-info">
                                                                <span className="item-name">{itemName}</span>
                                                                <span className="item-qty">{item.quantity_kg}{item.grocery_variants ? '' : ' kg'} × ₹{Number(item.unit_price).toLocaleString('en-IN')}/{unitName}</span>
                                                            </div>
                                                            <div className="item-subtotal">₹{Number(item.subtotal).toLocaleString('en-IN')}</div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            <div className="order-total-summary">
                                                <span>Order Total</span>
                                                <strong>₹{Number(order.total_amount).toLocaleString('en-IN')}</strong>
                                            </div>
                                        </div>

                                        {/* ── Status Actions ── */}
                                        {order.status === 'pending' && (
                                            <div className="order-actions">
                                                <button
                                                    className="status-action-btn status-action-btn--confirm"
                                                    onClick={() => updateStatus(order.id, 'confirmed')}
                                                    disabled={updatingId === order.id}
                                                >
                                                    {updatingId === order.id ? <span className="btn-spinner btn-spinner--sm" /> : '✓'} Confirm Order
                                                </button>
                                                <button
                                                    className="status-action-btn status-action-btn--cancel"
                                                    onClick={() => updateStatus(order.id, 'cancelled')}
                                                    disabled={updatingId === order.id}
                                                >
                                                    ✕ Cancel
                                                </button>
                                            </div>
                                        )}
                                        {order.status === 'confirmed' && (
                                            <div className="order-actions">
                                                <button
                                                    className="status-action-btn status-action-btn--deliver"
                                                    onClick={() => updateStatus(order.id, 'delivered')}
                                                    disabled={updatingId === order.id}
                                                >
                                                    {updatingId === order.id ? <span className="btn-spinner btn-spinner--sm" /> : '🚚'} Mark Delivered
                                                </button>
                                                <button
                                                    className="status-action-btn status-action-btn--cancel"
                                                    onClick={() => updateStatus(order.id, 'cancelled')}
                                                    disabled={updatingId === order.id}
                                                >
                                                    ✕ Cancel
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
