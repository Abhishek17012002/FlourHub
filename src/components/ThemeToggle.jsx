import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
    const { theme, toggleTheme } = useTheme();

    return (
        <button
            onClick={toggleTheme}
            className={`theme-toggle-btn theme-toggle-btn--${theme}`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
            {theme === 'dark' ? (
                <Sun size={18} className="theme-toggle-icon" />
            ) : (
                <Moon size={18} className="theme-toggle-icon" />
            )}
            <style>{`
        .theme-toggle-btn {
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
        .theme-toggle-btn:hover {
          border-color: var(--accent-color);
          color: var(--accent-color);
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        }
        .theme-toggle-icon {
          transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .theme-toggle-btn:active .theme-toggle-icon {
          transform: scale(0.9) rotate(45deg);
        }
      `}</style>
        </button>
    );
}
