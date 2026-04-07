import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const FlourIcon = () => (
    <svg width="40" height="40" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="24" fill="rgba(251,191,36,0.15)" />
        <path d="M12 32 C12 20 20 14 24 14 C28 14 36 20 36 32" stroke="#fbbf24" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <ellipse cx="24" cy="32" rx="12" ry="4" fill="#fbbf24" opacity="0.8" />
    </svg>
)

const NAV_ITEMS = [
    {
        path: '/dashboard/admin',
        label: 'Dashboard',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
            </svg>
        ),
    },
    {
        path: '/dashboard/admin/analytics',
        label: 'Performance',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
            </svg>
        ),
    },
    {
        path: '/dashboard/admin/merchants/analytics',
        label: 'Merchant Insights',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
        ),
    },
    {
        path: '/dashboard/admin/products',
        label: 'Products',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" />
                <path d="M16 3H8a2 2 0 00-2 2v2h12V5a2 2 0 00-2-2z" />
            </svg>
        ),
    },
    {
        path: '/dashboard/admin/orders',
        label: 'Orders',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <line x1="9" y1="12" x2="15" y2="12" /><line x1="9" y1="16" x2="13" y2="16" />
            </svg>
        ),
    },
    {
        path: '/dashboard/admin/stock',
        label: 'Stock',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
        ),
    },
    {
        path: '/dashboard/admin/profile',
        label: 'Profile',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
            </svg>
        ),
    },
]

export default function AdminSidebar({ activeTab, isOpen, onClose }) {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const [isCollapsed, setIsCollapsed] = useState(false)

    const handleLogout = () => {
        logout()
        navigate('/')
    }

    const handleNavigate = (path) => {
        navigate(path)
        if (onClose) onClose()
    }

    const [imageError, setImageError] = useState(false)

    return (
        <>
            <aside className={`sidebar sidebar--admin ${isOpen ? 'sidebar--open' : ''} ${isCollapsed ? 'sidebar--collapsed' : ''}`}>
                <button className="sidebar-close" onClick={onClose}>×</button>
                <div className="sidebar-header">
                    <div className="brand-logo brand-logo--small">
                        <FlourIcon />
                        {!isCollapsed && <span>FlourHub</span>}
                    </div>
                </div>

                <div className="sidebar-user-profile">
                    <div className="sidebar-avatar-wrap" onClick={() => !isOpen && setIsCollapsed(!isCollapsed)} style={{ cursor: 'pointer' }}>
                        <div className="sidebar-avatar">
                            {user?.profile_image_url && !imageError ? (
                                <img 
                                    src={user.profile_image_url} 
                                    alt="A" 
                                    onError={() => setImageError(true)}
                                />
                            ) : (
                                user?.full_name?.[0] || 'A'
                            )}
                        </div>
                    </div>
                    {!isCollapsed && (
                        <>
                            <div className="sidebar-user-name" onClick={() => handleNavigate('/dashboard/admin/profile')} style={{ cursor: 'pointer' }}>
                                {user?.full_name || 'Administrator'}
                            </div>
                            <div className="sidebar-user-role">Super Admin</div>
                            <button className="sidebar-logout-btn" onClick={handleLogout}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                                    <polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
                                </svg>
                                Sign Out
                            </button>
                        </>
                    )}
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
                                title={isCollapsed ? item.label : ''}
                            >
                                {item.icon}
                                {!isCollapsed && item.label}
                            </div>
                        )
                    })}
                </nav>

                {/* Collapse Toggle (Desktop only) */}
                <button
                    className="sidebar-toggle-btn"
                    onClick={() => setIsCollapsed(!isCollapsed)}
                    style={{
                        position: 'absolute',
                        bottom: '1rem',
                        right: isCollapsed ? '50%' : '1rem',
                        transform: isCollapsed ? 'translateX(50%)' : 'none',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-color)',
                        opacity: 0.5,
                        cursor: 'pointer',
                        padding: '0.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.3s ease',
                        zIndex: 10
                    }}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ transform: isCollapsed ? 'rotate(180deg)' : 'none' }}>
                        <polyline points="11 17 6 12 11 7" /><polyline points="18 17 13 12 18 7" />
                    </svg>
                </button>
            </aside>
            {isOpen && <div className="sidebar-overlay" onClick={onClose} />}
        </>
    )
}

