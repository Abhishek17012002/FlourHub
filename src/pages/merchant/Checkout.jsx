import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Store, MapPin } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useCart } from '../../contexts/CartContext'
import { useToast } from '../../contexts/ToastContext'
import { supabase } from '../../lib/supabaseClient'
import MerchantSidebar from '../../components/MerchantSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import OrderSuccessScreen from '../../components/OrderSuccessScreen'
import '../../styles/dashboard.css'
import '../../styles/checkout.css'

export default function Checkout() {
    const navigate = useNavigate()
    const { user, merchantProfile } = useAuth()
    const { items, totalAmount, totalItems, clearCart } = useCart()

    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const { showToast } = useToast()
    const [locating, setLocating] = useState(false)
    const [orderSuccessData, setOrderSuccessData] = useState(null)

    // Delivery Form State
    const [form, setForm] = useState({
        fullName: '', shopName: '', addressLine1: '', area: '', city: '', state: '', pincode: '', landmark: '', phone: ''
    })
    const [errors, setErrors] = useState({})

    // Address Persistence State
    const [saveAsNewDefault, setSaveAsNewDefault] = useState(false)
    const [hasInitialized, setHasInitialized] = useState(false)

    // Payment State
    const [paymentMethod, setPaymentMethod] = useState('cod')

    // Initialize form with profile data
    useEffect(() => {
        if (!hasInitialized && user && merchantProfile) {
            setForm({
                fullName: user.full_name || '',
                shopName: merchantProfile.shop_name || '',
                addressLine1: merchantProfile.address_line1 || '',
                area: merchantProfile.area || '',
                city: merchantProfile.city || '',
                state: merchantProfile.state || '',
                pincode: merchantProfile.pincode || '',
                landmark: merchantProfile.landmark || '',
                phone: user.phone || ''
            })
            setHasInitialized(true)
        }
    }, [user, merchantProfile, hasInitialized])

    const isFormChanged = useMemo(() => {
        if (!user || !merchantProfile) return false;
        return form.fullName !== (user.full_name || '') ||
               form.shopName !== (merchantProfile.shop_name || '') ||
               form.addressLine1 !== (merchantProfile.address_line1 || '') ||
               form.area !== (merchantProfile.area || '') ||
               form.city !== (merchantProfile.city || '') ||
               form.state !== (merchantProfile.state || '') ||
               form.pincode !== (merchantProfile.pincode || '') ||
               form.landmark !== (merchantProfile.landmark || '') ||
               form.phone !== (user.phone || '');
    }, [form, user, merchantProfile])

    useEffect(() => {
        if (!isFormChanged) setSaveAsNewDefault(false)
    }, [isFormChanged])




    // Redirect if cart is empty
    useEffect(() => {
        if (items.length === 0 && !loading) {
            navigate('/dashboard/merchant/shop', { replace: true })
        }
    }, [items, navigate, loading])

    const buildFullAddress = (f) => {
        const parts = [
            f.addressLine1.trim(),
            f.area.trim(),
            f.city.trim(),
            f.state.trim() + (f.pincode.trim() ? ' - ' + f.pincode.trim() : ''),
        ]
        if (f.landmark.trim()) parts.push('Near ' + f.landmark.trim())
        return parts.join(', ')
    }


    const updateField = (field, value) => {
        setForm(f => ({ ...f, [field]: value }))
        if (errors[field]) setErrors(e => ({ ...e, [field]: '' }))
    }

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            showToast('Geolocation is not supported by your browser', 'error')
            return
        }
        setLocating(true)
        navigator.geolocation.getCurrentPosition(
            async ({ coords }) => {
                try {
                    const res = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?lat=${coords.latitude}&lon=${coords.longitude}&format=json`,
                        { headers: { 'Accept-Language': 'en' } }
                    )
                    const data = await res.json()
                    const addr = data.address || {}
                    setForm(f => ({
                        ...f,
                        addressLine1: [addr.house_number, addr.road].filter(Boolean).join(' ') || f.addressLine1,
                        area: addr.suburb || addr.neighbourhood || addr.quarter || addr.county || f.area,
                        city: addr.city || addr.town || addr.village || f.city,
                        state: addr.state || f.state,
                        pincode: addr.postcode || f.pincode,
                    }))
                    setErrors(e => ({
                        ...e, addressLine1: '', area: '', city: '', state: '', pincode: ''
                    }))
                    showToast('Address auto-filled using location')
                } catch {
                    showToast('Failed to auto-fill address from location', 'error')
                } finally {
                    setLocating(false)
                }
            },
            (err) => {
                setLocating(false)
                console.error(err)
                showToast('Location access denied. Please allow location access.', 'error')
            },
            { timeout: 10000, enableHighAccuracy: true }
        )
    }

    const validateCheckout = () => {
        const newErrors = {}
        if (!form.fullName.trim()) newErrors.fullName = 'Required'
        if (!form.shopName.trim()) newErrors.shopName = 'Required'
        if (!form.addressLine1.trim()) newErrors.addressLine1 = 'Required'
        if (!form.area.trim()) newErrors.area = 'Required'
        if (!form.city.trim()) newErrors.city = 'Required'
        if (!form.state.trim()) newErrors.state = 'Required'
        if (!form.pincode.trim()) newErrors.pincode = 'Required'
        else if (!/^\d{6}$/.test(form.pincode.trim())) newErrors.pincode = 'Must be 6 digits'
        if (!form.phone.trim()) newErrors.phone = 'Required'
        else if (!/^\d{10}$/.test(form.phone.trim())) newErrors.phone = 'Must be 10 digits'

        setErrors(newErrors)

        if (Object.keys(newErrors).length > 0) {
            showToast('Please fill all required delivery details correctly.', 'error')
            return false
        }

        return true
    }

    const handlePlaceOrder = async () => {
        if (!validateCheckout()) return
        if (items.length === 0) return

        setLoading(true)
        try {
            const orderItems = items.map(i => ({
                product_id: i.product_id,
                grocery_variant_id: i.grocery_variant_id,
                quantity_kg: i.quantity_kg,
                unit_price: i.unit_price,
            }))



            // IMPORTANT: Since DB migrations failed in this agentic session, we fallback to the EXISTING 'place_order' RPC.
            // When the DB is updated to support place_order_v2, swap to that RPC and pass delivery/payment parameters.

            const rpcName = 'place_order'
            const rpcParams = {
                p_merchant_id: merchantProfile.id,
                p_items: orderItems,
            }

            /* Future:
            const rpcName = 'place_order_v2'
            const rpcParams = {
                p_merchant_id: merchantProfile.id,
                p_items: orderItems,
                p_delivery_details: form,
                p_payment_method: paymentMethod,
                p_payment_details: null,
                p_delivery_charge: deliveryCharge
            }
            */

            const { data: orderId, error: rpcErr } = await supabase.rpc(rpcName, rpcParams)

            if (rpcErr) throw rpcErr

            // Persistence Logic
            if (saveAsNewDefault && isFormChanged) {
                const fullAddress = buildFullAddress(form);
                await supabase.from('users').update({ full_name: form.fullName }).eq('id', user.id);
                await supabase.from('merchants').update({
                    shop_name: form.shopName,
                    address_line1: form.addressLine1,
                    area: form.area,
                    city: form.city,
                    state: form.state,
                    pincode: form.pincode,
                    landmark: form.landmark,
                    shop_address: fullAddress
                }).eq('id', merchantProfile.id);
            }

            const successData = {
                orderId: orderId,
                items: [...items], // Copy items before clearing
                totalAmount: totalAmount
            }

            clearCart()
            setOrderSuccessData(successData)

        } catch (err) {
            console.error('Checkout Error:', err)
            showToast(err.message || 'Failed to place order. Try again.', 'error')
            setLoading(false)
        }
    }

    if (orderSuccessData) {
        return (
            <OrderSuccessScreen
                orderId={orderSuccessData.orderId}
                items={orderSuccessData.items}
                totalAmount={orderSuccessData.totalAmount}
                estimatedTime="35–45 mins"
                merchantName="FlourHub Distribution"
                onTrackOrder={() => navigate('/dashboard/merchant/orders', { state: { newOrderId: orderSuccessData.orderId } })}
                onContinueShopping={() => navigate('/dashboard/merchant/shop')}
            />
        )
    }

    return (
        <div className="dashboard-layout">
            <MerchantSidebar
                activeTab="my orders" // Highlight orders since this leads there
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Checkout"
                    subtitle="Review your order and provide delivery details"
                    onMenuClick={() => setIsSidebarOpen(true)}
                />

                <div className="checkout-container">

                    {/* Left Column: Delivery & Payment */}
                    <div className="checkout-main">

                        {/* Delivery Details Section */}
                        <section className="checkout-section">
                            <div className="section-header">
                                <div className="section-icon">
                                    <MapPin size={20} />
                                </div>
                                <h2>Delivery Address (Shop Address)</h2>
                                <button
                                    type="button"
                                    className="btn-location"
                                    onClick={useCurrentLocation}
                                    disabled={locating}
                                    style={{ marginLeft: 'auto' }}
                                >
                                    {locating ? <span className="btn-spinner btn-spinner--sm" /> : <MapPin size={14} />}
                                    Auto-fill Location
                                </button>
                            </div>

                            <div className="checkout-form auth-form" style={{ marginTop: 0 }}>
                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>Full Name <span className="req-star">*</span></label>
                                        <input type="text" value={form.fullName} onChange={e => updateField('fullName', e.target.value)} className={`form-input ${errors.fullName ? 'input-error' : ''}`} placeholder="Receiver's name" />
                                    </div>
                                    <div className="form-group">
                                        <label>Phone Number <span className="req-star">*</span></label>
                                        <input type="text" maxLength={10} value={form.phone} onChange={e => updateField('phone', e.target.value.replace(/\D/g, ''))} className={`form-input ${errors.phone ? 'input-error' : ''}`} placeholder="10-digit mobile number" />
                                    </div>
                                </div>

                                <div className="form-group">
                                    <label>Shop Name <span className="req-star">*</span></label>
                                    <input type="text" value={form.shopName} onChange={e => updateField('shopName', e.target.value)} className={`form-input ${errors.shopName ? 'input-error' : ''}`} placeholder="Business or shop name" />
                                </div>

                                <div className="form-group">
                                    <label>Building / Flat / Address Line 1 <span className="req-star">*</span></label>
                                    <input type="text" value={form.addressLine1} onChange={e => updateField('addressLine1', e.target.value)} className={`form-input ${errors.addressLine1 ? 'input-error' : ''}`} placeholder="House No., Building Name, Street" />
                                </div>

                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>Area / Locality <span className="req-star">*</span></label>
                                        <input type="text" value={form.area} onChange={e => updateField('area', e.target.value)} className={`form-input ${errors.area ? 'input-error' : ''}`} placeholder="Area name" />
                                    </div>
                                    <div className="form-group">
                                        <label>Landmark <span className="opt-label">(Optional)</span></label>
                                        <input type="text" value={form.landmark} onChange={e => updateField('landmark', e.target.value)} className="form-input" placeholder="Near Apollo Pharmacy" />
                                    </div>
                                </div>

                                <div className="form-grid">
                                    <div className="form-group">
                                        <label>City <span className="req-star">*</span></label>
                                        <input type="text" value={form.city} onChange={e => updateField('city', e.target.value)} className={`form-input ${errors.city ? 'input-error' : ''}`} placeholder="City name" />
                                    </div>
                                    <div className="form-group">
                                        <label>State <span className="req-star">*</span></label>
                                        <input type="text" value={form.state} onChange={e => updateField('state', e.target.value)} className={`form-input ${errors.state ? 'input-error' : ''}`} placeholder="State name" />
                                    </div>
                                </div>

                                <div className="form-group" style={{ maxWidth: '50%' }}>
                                    <label>Pincode <span className="req-star">*</span></label>
                                    <input type="text" maxLength={6} value={form.pincode} onChange={e => updateField('pincode', e.target.value.replace(/\D/g, ''))} className={`form-input ${errors.pincode ? 'input-error' : ''}`} placeholder="6-digit pincode" />
                                </div>
                                
                                {isFormChanged && (
                                    <label className="save-address-checkbox-container">
                                        <input 
                                            type="checkbox" 
                                            checked={saveAsNewDefault} 
                                            onChange={e => setSaveAsNewDefault(e.target.checked)} 
                                        />
                                        <div className="save-address-label">
                                            <div className="save-address-title">Save these changes as my default shop address</div>
                                            <div className="save-address-desc">Update your profile with these modified details for future orders.</div>
                                        </div>
                                    </label>
                                )}
                            </div>
                        </section>

                        {/* Payment Options Section */}
                        <section className="checkout-section">
                            <div className="section-header">
                                <div className="section-icon">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></svg>
                                </div>
                                <h2>Payment Method</h2>
                            </div>

                            <div className="payment-grid">
                                <div
                                    className={`payment-card ${paymentMethod === 'cod' ? 'active' : ''}`}
                                    onClick={() => setPaymentMethod('cod')}
                                >
                                    <div className="payment-card-icon">💵</div>
                                    <div style={{ fontWeight: 600 }}>Cash on Delivery</div>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-color-muted)' }}>Pay when order arrives</div>
                                </div>
                            </div>

                        </section>

                    </div>

                    {/* Right Column: Order Summary (Sticky) */}
                    <div>
                        <div className="checkout-summary-card">
                            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, paddingBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>Order Summary</h3>

                            <div className="summary-items-list">
                                {items.map(item => {
                                    const itemId = item.grocery_variant_id || item.product_id
                                    const isGrocery = !!item.grocery_variant_id
                                    const unitLabel = isGrocery ? 'unit' : 'kg'

                                    return (
                                        <div key={itemId} className="summary-item">
                                            {item.thumbnail_url ? (
                                                <img src={item.thumbnail_url} alt={item.name} className="summary-item-img" />
                                            ) : (
                                                <div className="summary-item-img" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>
                                                    {isGrocery ? '🥕' : '📦'}
                                                </div>
                                            )}

                                            <div className="summary-item-details">
                                                <div className="summary-item-name">{item.name}</div>
                                                <div className="summary-item-qty">{item.quantity_kg} {unitLabel} × ₹{item.unit_price}</div>
                                            </div>
                                            <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                                                ₹{(item.quantity_kg * item.unit_price).toLocaleString('en-IN')}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            <button
                                className="btn-secondary"
                                style={{ padding: '0.5rem', fontSize: '0.85rem' }}
                                onClick={() => navigate('/dashboard/merchant/shop')}
                            >
                                ← Back to Shop / Edit Cart
                            </button>

                            <div className="checkout-totals" style={{ marginTop: '0.5rem' }}>
                                <div className="total-row">
                                    <span>Items Total ({totalItems})</span>
                                    <span>₹{totalAmount.toLocaleString('en-IN')}</span>
                                </div>
                                <div className="total-row">
                                    <span>Delivery Charge</span>
                                    <span style={{ color: '#4ade80' }}>Free</span>
                                </div>
                                <div className="total-row grand-total">
                                    <span>You Pay</span>
                                    <span>₹{totalAmount.toLocaleString('en-IN')}</span>
                                </div>
                            </div>

                            <button
                                className="btn-primary place-order-btn"
                                onClick={handlePlaceOrder}
                                disabled={loading || items.length === 0}
                            >
                                {loading ? <span className="btn-spinner" /> : `Place Order • ₹${totalAmount.toLocaleString('en-IN')}`}
                            </button>
                        </div>
                    </div>

                </div>

            </main>
        </div>
    )
}
