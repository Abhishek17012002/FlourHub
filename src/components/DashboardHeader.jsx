import React from 'react';
import RefreshButton from './RefreshButton';
import ThemeToggle from './ThemeToggle';

export default function DashboardHeader({ title, subtitle, onMenuClick, showLive, children }) {
    return (
        <div className="dashboard-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <button className="mobile-toggle" onClick={onMenuClick}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" />
                    </svg>
                </button>
                <div style={{ flex: 1 }}>
                    <h1 className="dashboard-title">{title}</h1>
                    {subtitle && <p className="dashboard-sub">{subtitle}</p>}
                </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {showLive && <div className="live-indicator"><span className="live-dot" />Live</div>}
                <RefreshButton />
                <ThemeToggle />
                {children}
            </div>
        </div>
    );
}
