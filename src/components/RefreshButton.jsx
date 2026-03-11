import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';

export default function RefreshButton() {
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleRefresh = () => {
        setIsRefreshing(true);
        // Smooth refresh experience
        setTimeout(() => {
            window.location.reload();
        }, 600);
    };

    return (
        <button
            onClick={handleRefresh}
            className={`refresh-btn ${isRefreshing ? 'refresh-btn--spinning' : ''}`}
            title="Refresh Dashboard"
            disabled={isRefreshing}
        >
            <RefreshCw size={18} />
            <style>{`
        .refresh-btn {
          background: var(--card-bg);
          border: 1px solid var(--border-color);
          color: var(--text-color);
          width: 40px;
          height: 40px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all var(--transition-speed);
          backdrop-filter: blur(8px);
        }
        .refresh-btn:hover:not(:disabled) {
          border-color: var(--accent-color);
          color: var(--accent-color);
          transform: translateY(-1px);
        }
        .refresh-btn:disabled {
          opacity: 0.7;
          cursor: wait;
        }
        .refresh-btn--spinning svg {
          animation: spin 0.6s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
        </button>
    );
}
