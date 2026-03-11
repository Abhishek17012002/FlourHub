import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useCart } from '../contexts/CartContext'

const FlourIcon = () => (
    <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="24" fill="rgba(251,191,36,0.15)" />
        <path d="M12 32 C12 20 20 14 24 14 C28 14 36 20 36 32" stroke="#fbbf24" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <ellipse cx="24" cy="32" rx="12" ry="4" fill="#fbbf24" opacity="0.8" />
    </svg>
)

const NAV_ITEMS = [
    {
        path: '/dashboard/merchant/shop',
        label: 'Shop',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 01-8 0" />
            </svg>
        ),
    },
    {
        path: '/dashboard/merchant/groceries',
        label: 'Groceries',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
        ),
    },
    {
        path: '/dashboard/merchant/orders',
        label: 'My Orders',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <line x1="9" y1="12" x2="15" y2="12" /><line x1="9" y1="16" x2="13" y2="16" />
            </svg>
        ),
    },
    {
        path: '/dashboard/merchant/profile',
        label: 'Profile',
        icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
            </svg>
        ),
    },
]

export default function MerchantSidebar({ activeTab, onCartOpen, isOpen, onClose }) {
    const { user, merchantProfile, logout } = useAuth()
    const { itemCount } = useCart()
    const navigate = useNavigate()
    const location = useLocation()

    const handleLogout = () => {
        logout()
        navigate('/')
    }

    const handleNavigate = (path) => {
        navigate(path)
        if (onClose) onClose()
    }

    return (
        <>
            <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
                <button className="sidebar-close" onClick={onClose}>×</button>
                <div className="sidebar-header">
                    <div className="brand-logo brand-logo--small">
                        <FlourIcon />
                        <span>FlourHub</span>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    {NAV_ITEMS.map(item => {
                        const isActive = activeTab
                            ? activeTab === item.label.toLowerCase()
                            : location.pathname === item.path

                        return (
                            <div
                                key={item.label}
                                className={`nav-item ${isActive ? 'nav-item--active' : ''}`}
                                onClick={() => handleNavigate(item.path)}
                            >
                                {item.icon}
                                {item.label}
                            </div>
                        )
                    })}

                    {/* Cart Button */}
                    {onCartOpen && (
                        <div className="nav-item nav-item--cart" onClick={onCartOpen}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                                <path d="M1 1h4l2.68 13.39a2 2 0 001.99 1.61h9.72a2 2 0 001.99-1.61L23 6H6" />
                            </svg>
                            Cart
                            {itemCount > 0 && <span className="cart-badge">{itemCount}</span>}
                        </div>
                    )}
                </nav>

                <div className="sidebar-footer">
                    <div className="user-info">
                        <div className="user-avatar">
                            {merchantProfile?.profile_image_url ? (
                                <img
                                    src={merchantProfile.profile_image_url}
                                    alt="Avatar"
                                    style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                                />
                            ) : (
                                user?.full_name?.[0]?.toUpperCase() || 'M'
                            )}
                        </div>
                        <div>
                            <div className="user-name">{user?.full_name || 'Merchant'}</div>
                            <div className="user-role">{merchantProfile?.shop_name || 'Merchant'}</div>
                        </div>
                    </div>
                    <button className="logout-btn" onClick={handleLogout}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                            <polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        Sign Out
                    </button>
                </div>
            </aside>
            {isOpen && <div className="sidebar-overlay" onClick={onClose} />}
        </>
    )
}
