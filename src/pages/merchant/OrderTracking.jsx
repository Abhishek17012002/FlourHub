import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion' // eslint-disable-line no-unused-vars
import { 
  Package, 
  Truck, 
  CheckCircle, 
  XCircle, 
  Clock, 
  ChevronLeft, 
  ExternalLink,
  Ban,
  Copy,
  HeadphonesIcon
} from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import '../../styles/order-tracking-premium.css'

/* ============================================
   Helper: Microcopy & Status Logic
   ============================================ */
const STATUS_META = {
  pending: {
    label: 'Pending',
    desc: 'Order received and being prepared',
    color: '#fb923c',
    progress: 0,
    icon: Package
  },
  confirmed: {
    label: 'Confirmed',
    desc: 'Courier assigned and transit starting',
    color: '#3b82f6',
    progress: 50,
    icon: Truck
  },
  delivered: {
    label: 'Delivered',
    desc: 'Successfully arrived at shop',
    color: '#22c55e',
    progress: 100,
    icon: CheckCircle
  },
  cancelled: {
    label: 'Cancelled',
    desc: 'Order was terminated',
    color: '#ef4444',
    progress: 100,
    icon: XCircle
  }
}

const formatTime = (iso) => {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true
  }).toLowerCase()
}

const estimateDelivery = (iso, status) => {
  if (!iso || status === 'delivered' || status === 'cancelled') return ''
  const d = new Date(iso)
  d.setMinutes(d.getMinutes() + 45)
  return formatTime(d.toISOString())
}

/* ============================================
   Main Component
   ============================================ */
export default function OrderTracking() {
  const { orderId } = useParams()
  const navigate = useNavigate()
  const { merchantProfile } = useAuth()
  const { showToast } = useToast()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 600)

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 600)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const fetchOrder = useCallback(async () => {
    if (!orderId || !merchantProfile?.id) return
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id, total_amount, status, notes, created_at, updated_at,
        order_items (
          id, quantity_kg, unit_price, subtotal, product_id, grocery_variant_id,
          products ( id, name, thumbnail_url ),
          grocery_variants (
            id, name, stock,
            groceries ( id, name, thumbnail_url )
          )
        )
      `)
      .eq('id', orderId)
      .eq('merchant_id', merchantProfile.id)
      .single()

    if (!error && data) setOrder(data)
    setLoading(false)
  }, [orderId, merchantProfile?.id])

  useEffect(() => { fetchOrder() }, [fetchOrder])

  // Realtime Integration
  useEffect(() => {
    if (!orderId) return
    const channel = supabase
      .channel(`order-live-${orderId}`)
      .on('postgres_changes', 
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
        (payload) => {
          // If status changed, refetch to get updated_at correctly
          if (payload.new.status !== order?.status) {
            fetchOrder()
          } else {
            setOrder(prev => ({ ...prev, ...payload.new }))
          }
          showToast(`Order status updated to ${payload.new.status}`)
        }
      )
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [orderId, showToast, order?.status, fetchOrder])

  const copyOrderId = () => {
    navigator.clipboard.writeText(order.id)
    showToast('Order ID copied to clipboard!')
  }

  const handleCancel = async () => {
    setCancelling(true)
    try {
      const { error } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', orderId)
      if (error) throw error
      showToast('Order cancelled successfully.')
      await fetchOrder()
    } catch (err) {
      showToast(err.message || 'Failed to cancel order', 'error')
    } finally {
      setCancelling(false)
    }
  }

  if (loading) return (
    <div className="ot-wrapper">
      <div className="ot-card" style={{ height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="btn-spinner" />
      </div>
    </div>
  )

  if (!order) return (
    <div className="ot-wrapper">
      <div className="ot-card">Order not found.</div>
    </div>
  )

  const status = order.status
  const isCancelled = status === 'cancelled'
  const isDelivered = status === 'delivered'
  const meta = STATUS_META[status] || STATUS_META.pending

  return (
    <div className="ot-wrapper">
      <motion.div 
        className="ot-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {/* ---- Top Header ---- */}
        <header className="ot-header">
          <div className="ot-header-left">
            <button className="ot-back-link" onClick={() => navigate('/dashboard/merchant/orders')}>
              <ChevronLeft size={16} /> Back to Dashboard
            </button>
            <div className="ot-id-row">
              <span className="ot-id">#{order.id.slice(0, 8).toUpperCase()}</span>
              <button className="ot-copy-btn" onClick={copyOrderId} title="Copy Order ID"><Copy size={12} /></button>
            </div>
            <h1 className="ot-title">
              {order.order_items?.[0]?.products?.name || order.order_items?.[0]?.grocery_variants?.groceries?.name || 'Bulk Order'}
              {order.order_items?.length > 1 && ` +${order.order_items.length - 1} items`}
            </h1>
          </div>
          <div className="ot-header-right">
            <span className="ot-price-header">₹{Number(order.total_amount).toLocaleString('en-IN')}</span>
            <motion.div 
              className={`ot-badge-pill ot-badge--${status}`}
              animate={isCancelled ? { x: [0, -2, 2, -2, 2, 0] } : { opacity: [1, 0.8, 1] }}
              transition={{ duration: isCancelled ? 0.5 : 2, repeat: isCancelled ? 0 : Infinity }}
            >
              {meta.icon && <meta.icon size={14} />}
              {status}
            </motion.div>
            <span className="ot-date-pill">
              {new Date(isCancelled ? order.updated_at : order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
          </div>
        </header>

        <section className={`ot-tracker-container ${isCancelled ? 'is-cancelled-mode' : ''}`}>
          <div className="ot-steps-row">
            {/* Background & Fill Lines */}
            <div className={`ot-line-container ${isCancelled ? 'ot-line--dashed' : ''}`}>
              <motion.div 
                className={`ot-fill-line ${isCancelled ? 'is-cancelled' : ''}`}
                initial={isMobile ? { height: 0 } : { width: 0 }}
                animate={isMobile ? { height: `${meta.progress}%`, width: '4px' } : { width: `${meta.progress}%`, height: '6px' }}
                transition={{ duration: 1.2, ease: "anticipate" }}
              />
            </div>

            {/* Steps Nodes */}
            {['pending', 'confirmed', isCancelled ? 'cancelled' : 'delivered'].map((s, i) => {
              const StepIcon = STATUS_META[s].icon
              const currentIndex = status === 'pending' ? 0 : status === 'confirmed' ? 1 : 2
              const isStepDone = isCancelled ? (s === 'pending' || s === 'cancelled') : (i <= currentIndex)
              const isStepActive = s === status
              
              let stepTime = ''
              if (s === 'pending') stepTime = formatTime(order.created_at)
              if (s === 'confirmed' && (status === 'confirmed' || isDelivered)) stepTime = formatTime(order.updated_at)
              if (s === 'delivered' && isDelivered) stepTime = formatTime(order.updated_at)
              if (s === 'cancelled' && isCancelled) stepTime = formatTime(order.updated_at)
              if (status === 'pending' && s === 'confirmed') stepTime = `Est: ${estimateDelivery(order.created_at, status)}`

              return (
                <div key={s} className={`ot-step ot-step--${s} ${isStepDone ? 'is-done' : ''} ${isStepActive ? 'is-active' : ''}`}>
                  <motion.div 
                    className="ot-step-point"
                    whileHover={{ scale: 1.15 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    {isStepDone ? <StepIcon size={18} /> : <div className="step-dot-inner" />}
                  </motion.div>
                  <span className="ot-step-label">{STATUS_META[s].label}</span>
                  {stepTime && <span className="ot-step-time">{stepTime}</span>}
                  {isStepActive && <motion.span initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="ot-step-desc">{STATUS_META[s].desc}</motion.span>}
                </div>
              )
            })}
          </div>
        </section>

        {/* ---- Order Details ---- */}
        <section className="ot-items-list">
          {order.order_items?.map((item, idx) => {
            const name = item.products?.name || item.grocery_variants?.groceries?.name || 'Product'
            const thumb = item.products?.thumbnail_url || item.grocery_variants?.groceries?.thumbnail_url
            return (
              <motion.div 
                key={item.id} 
                className="ot-item-row"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + (idx * 0.1) }}
              >
                <div className="ot-item-left">
                  <img src={thumb || '/placeholder.png'} alt={name} className="ot-item-img" />
                  <div className="ot-item-info">
                    <span className="ot-item-name">{name}</span>
                    <span className="ot-item-meta">{item.quantity_kg} {item.grocery_variants ? 'Units' : 'kg'} × ₹{item.unit_price}</span>
                  </div>
                </div>
                <div className="ot-item-price">₹{Number(item.subtotal).toLocaleString('en-IN')}</div>
              </motion.div>
            )
          })}
        </section>

        <div className="ot-line-divider" />

        <div className="ot-total-bar">
          <span className="ot-total-label">Grand Total</span>
          <span className="ot-total-val">₹{Number(order.total_amount).toLocaleString('en-IN')}</span>
        </div>

        {/* ---- Cancellation Notice (Prominent) ---- */}
        {isCancelled && (
          <motion.section 
            className="ot-cancelled-notice"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <div className="ot-notice-header">
              <XCircle className="ot-notice-icon" size={24} />
              <div>
                <h3>Order Cancelled</h3>
                <p>This order was terminated on {new Date(order.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })} at {formatTime(order.updated_at)}.</p>
              </div>
            </div>
            <div className="ot-notice-divider" />
            <div className="ot-notice-footer">
              <p>Refunds (if any) will be processed to your source account within 2-3 business days. Need help?</p>
              <button className="ot-contact-link">Contact Support team</button>
            </div>
          </motion.section>
        )}

        <footer className="ot-actions">
          <AnimatePresence mode="wait">
            {(status === 'pending' || status === 'confirmed') ? (
              <motion.button
                key="cancel"
                className="ot-cancel-btn"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleCancel}
                disabled={cancelling}
              >
                {cancelling ? <div className="btn-spinner btn-spinner--sm" /> : <Ban size={18} />}
                Cancel Order
              </motion.button>
            ) : status === 'cancelled' ? (
              <div className="ot-status-result cancelled">
                <XCircle size={20} />
                <span>Order was cancelled</span>
                <button className="ot-reorder-link" onClick={() => navigate('/dashboard/merchant/shop')}>Buy items again</button>
              </div>
            ) : (
              <motion.button
                key="delivered"
                className="ot-buy-again-premium"
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/dashboard/merchant/shop')}
              >
                <CheckCircle size={18} />
                Order Delivered — Buy Again
              </motion.button>
            )}
          </AnimatePresence>
          <button className="ot-support-btn">
            <HeadphonesIcon size={16} /> Support
          </button>
        </footer>
      </motion.div>

      <style>{`
        .ot-back-link:hover { color: var(--ot-confirmed); transform: translateX(-4px); }
        .ot-id-row { display: flex; align-items: center; gap: 0.5rem; }
        .ot-copy-btn { 
          background: var(--ot-border); 
          border: none; 
          border-radius: 4px; 
          padding: 2px 4px; 
          color: var(--ot-text-soft); 
          cursor: pointer; 
          display: flex; 
          align-items: center; 
          justify-content: center;
          transition: all 0.2s;
        }
        .ot-copy-btn:hover { background: var(--ot-text-soft); color: #fff; }
        .ot-date-pill {
          font-size: 0.75rem;
          color: var(--ot-text-soft);
          background: var(--ot-bg);
          padding: 0.25rem 0.6rem;
          border-radius: 6px;
          border: 1px solid var(--ot-border);
        }
        .btn-spinner {
          width: 20px;
          height: 20px;
          border: 2px solid rgba(0,0,0,0.1);
          border-top-color: currentColor;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}
