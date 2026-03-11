import { useState } from 'react'
import { useCart } from '../contexts/CartContext'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabaseClient'
import '../styles/products.css'

export default function CartDrawer({ onClose, onOrderPlaced }) {
    const { items, updateQty, removeFromCart, clearCart, totalAmount, itemCount } = useCart()
    const { merchantProfile } = useAuth()
    const [placing, setPlacing] = useState(false)
    const [error, setError] = useState('')

    const handlePlaceOrder = async () => {
        if (!merchantProfile?.id) { setError('Merchant profile not found'); return }
        if (items.length === 0) { setError('Your cart is empty'); return }

        setPlacing(true)
        setError('')

        try {
            const orderItems = items.map(i => ({
                product_id: i.product_id,
                grocery_variant_id: i.grocery_variant_id,
                quantity_kg: i.quantity_kg,
                unit_price: i.unit_price,
            }))

            const { data, error: rpcErr } = await supabase.rpc('place_order', {
                p_merchant_id: merchantProfile.id,
                p_items: orderItems,
            })

            if (rpcErr) throw new Error(rpcErr.message)

            clearCart()
            onOrderPlaced(data)
        } catch (err) {
            setError(err.message || 'Failed to place order. Please try again.')
        } finally {
            setPlacing(false)
        }
    }

    return (
        <>
            {/* Backdrop */}
            <div className="cart-backdrop" onClick={onClose} />

            {/* Drawer */}
            <div className="cart-drawer">
                <div className="cart-drawer-header">
                    <div className="header-content">
                        <div className="header-title-row">
                            <h2 className="cart-title">Your Cart</h2>
                            <span className="cart-count-badge">{itemCount}</span>
                        </div>
                        <p className="cart-sub">Review your items before checkout</p>
                    </div>
                    <button className="cart-close-btn" onClick={onClose} aria-label="Close Cart">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                {items.length === 0 ? (
                    <div className="cart-empty-state">
                        <div className="empty-state-visual">
                            <div className="empty-circle">
                                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                                </svg>
                            </div>
                        </div>
                        <h3>Your cart is empty</h3>
                        <p>Items you add to your cart will appear here.</p>
                        <button className="continue-shopping-btn" onClick={onClose}>
                            Continue Shopping
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="cart-items-container">
                            {items.map((item, index) => {
                                const itemKey = item.grocery_variant_id
                                    ? `variant-${item.grocery_variant_id}`
                                    : `product-${item.product_id}`
                                const isGrocery = !!item.grocery_variant_id
                                const itemId = item.grocery_variant_id || item.product_id
                                const unitLabel = isGrocery ? 'unit' : 'kg'

                                return (
                                    <div key={itemKey} className="new-cart-item" style={{ animationDelay: `${index * 0.05}s` }}>
                                        <div className="item-main">
                                            <div className="item-image-wrapper">
                                                {item.thumbnail_url ? (
                                                    <img src={item.thumbnail_url} alt={item.name} className="item-thumbnail" />
                                                ) : (
                                                    <div className="thumbnail-fallback">📦</div>
                                                )}
                                            </div>
                                            <div className="item-details">
                                                <h4 className="item-name">{item.name}</h4>
                                                <div className="item-price-info">
                                                    <span className="price-per-unit">₹{item.unit_price}/{unitLabel}</span>
                                                    <span className="stock-alert">Max: {item.max_stock} available</span>
                                                </div>
                                            </div>
                                            <button
                                                className="item-delete-btn"
                                                onClick={() => removeFromCart(itemId, isGrocery)}
                                                aria-label="Remove item"
                                            >
                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                    <polyline points="3 6 5 6 21 6" />
                                                    <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" />
                                                </svg>
                                            </button>
                                        </div>

                                        <div className="item-actions">
                                            <div className="premium-qty-control">
                                                <button
                                                    className="qty-action-btn"
                                                    onClick={() => updateQty(itemId, Math.max(0, item.quantity_kg - 1), isGrocery)}
                                                    aria-label="Decrease quantity"
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                                </button>
                                                <span className="qty-val">{item.quantity_kg}</span>
                                                <button
                                                    className="qty-action-btn"
                                                    onClick={() => updateQty(itemId, Math.min(item.quantity_kg + 1, item.max_stock), isGrocery)}
                                                    disabled={item.quantity_kg >= item.max_stock}
                                                    aria-label="Increase quantity"
                                                >
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                                </button>
                                            </div>
                                            <div className="item-total-price">
                                                ₹{(item.quantity_kg * item.unit_price).toLocaleString('en-IN')}
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>

                        <div className="cart-premium-footer">
                            <div className="summary-section">
                                <div className="summary-row">
                                    <span>Subtotal</span>
                                    <span>₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="summary-row total">
                                    <span>Total Amount</span>
                                    <span className="grand-total">₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                </div>
                            </div>

                            {error && (
                                <div className="cart-error-banner">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                                    </svg>
                                    {error}
                                </div>
                            )}

                            <div className="cart-footer-actions">
                                <button
                                    className="checkout-btn"
                                    onClick={handlePlaceOrder}
                                    disabled={placing}
                                >
                                    {placing ? (
                                        <><span className="premium-spinner" /> Processing...</>
                                    ) : (
                                        <>Place Order • ₹{totalAmount.toLocaleString('en-IN')}</>
                                    )}
                                </button>
                                <button className="clear-cart-link" onClick={() => { clearCart(); onClose() }}>
                                    Clear Cart
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </>
    )
}
