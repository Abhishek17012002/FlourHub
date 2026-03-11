import './PINKeypad.css'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

export default function PINKeypad({ pin, onChange, maxLength = 5 }) {
    const handleKey = (key) => {
        if (key === 'del') {
            onChange(pin.slice(0, -1))
        } else if (key === '') {
            return
        } else if (pin.length < maxLength) {
            onChange(pin + key)
        }
    }

    return (
        <div className="pin-container">
            {/* PIN Display */}
            <div className="pin-display">
                {Array.from({ length: maxLength }).map((_, i) => (
                    <div
                        key={i}
                        className={`pin-dot ${i < pin.length ? 'filled' : ''} ${i === pin.length && pin.length < maxLength ? 'active' : ''}`}
                    />
                ))}
            </div>

            {/* Keypad Grid */}
            <div className="pin-keypad">
                {KEYS.map((key, idx) => (
                    <button
                        key={idx}
                        type="button"
                        className={`pin-key ${key === '' ? 'pin-key--empty' : ''} ${key === 'del' ? 'pin-key--del' : ''}`}
                        onClick={() => handleKey(key)}
                        disabled={key === ''}
                        aria-label={key === 'del' ? 'Delete' : key === '' ? '' : key}
                    >
                        {key === 'del' ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
                                <line x1="18" y1="9" x2="12" y2="15" />
                                <line x1="12" y1="9" x2="18" y2="15" />
                            </svg>
                        ) : key}
                    </button>
                ))}
            </div>
        </div>
    )
}
