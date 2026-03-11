export default function Logo({ className = '' }) {
    return (
        <div className={`logo-container ${className}`} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <svg width="40" height="40" viewBox="0 0 48 48" fill="none" className="logo-svg">
                {/* The "Golden Arch" shape */}
                <path
                    d="M12 34 C12 20 20 12 24 12 C28 12 36 20 36 34"
                    stroke="#FBBF24"
                    strokeWidth="4"
                    fill="none"
                    strokeLinecap="round"
                />
                {/* The base/ellipse of the arch */}
                <ellipse cx="24" cy="34" rx="12" ry="6" fill="#FBBF24" />
            </svg>
            <span className="logo-text" style={{ color: '#FBBF24', fontSize: '1.75rem', fontWeight: '800', letterSpacing: '-0.02em', fontFamily: 'Inter, system-ui, sans-serif' }}>FlourHub</span>
        </div>
    )
}
