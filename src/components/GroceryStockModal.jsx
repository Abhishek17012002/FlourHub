import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export default function GroceryStockModal({ variant, onClose, onSaved }) {
    const [quantity, setQuantity] = useState('')
    const [type, setType] = useState('ADD')
    const [note, setNote] = useState('')
    const [isSaving, setIsSaving] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!quantity || quantity <= 0) return

        setIsSaving(true)
        setError('')

        try {
            const { error: rpcErr } = await supabase.rpc('admin_adjust_grocery_stock', {
                p_variant_id: variant.id,
                p_quantity: Number(quantity),
                p_type: type,
                p_note: note || null,
            })
            if (rpcErr) throw rpcErr
            onSaved()
        } catch (err) {
            setError(err.message)
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h2>Stock Adjustment</h2>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                <div className="variant-info-banner">
                    <span className="banner-label">Adjusting stock for:</span>
                    <span className="banner-value">{variant.name}</span>
                    <span className="banner-current">Current: {variant.stock}</span>
                </div>

                <form onSubmit={handleSubmit} className="modal-form">
                    <div className="form-group">
                        <label>Adjustment Type</label>
                        <div className="type-toggle">
                            <button
                                type="button"
                                className={`type-btn ${type === 'ADD' ? 'active add' : ''}`}
                                onClick={() => setType('ADD')}
                            >ADD</button>
                            <button
                                type="button"
                                className={`type-btn ${type === 'REDUCE' ? 'active reduce' : ''}`}
                                onClick={() => setType('REDUCE')}
                            >REDUCE</button>
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Quantity</label>
                        <input
                            className="form-input"
                            type="number"
                            step="0.1"
                            value={quantity}
                            onChange={e => setQuantity(e.target.value)}
                            placeholder="Enter quantity"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label>Note</label>
                        <textarea
                            className="form-input"
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="Reason for adjustment..."
                            rows={2}
                        />
                    </div>

                    {error && <div className="error-banner">{error}</div>}

                    <div className="modal-actions">
                        <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
                        <button type="submit" className="btn-primary" disabled={isSaving}>
                            {isSaving ? <span className="btn-spinner btn-spinner--dark" /> : 'Confirm Adjustment'}
                        </button>
                    </div>
                </form>
            </div>

            <style>{`
                .variant-info-banner { background: rgba(251, 191, 36, 0.1); border: 1px solid rgba(251, 191, 36, 0.2); padding: 12px; border-radius: 8px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 4px; }
                .banner-label { font-size: 0.75rem; color: var(--text-color); }
                .banner-value { font-weight: 700; color: var(--text-color); font-size: 1.1rem; }
                .banner-current { font-size: 0.8rem; color: #fbbf24; }
                .type-toggle { display: flex; gap: 0; background: var(--card-bg); border-radius: 8px; padding: 4px; border: 1px solid var(--border-color); }
                .type-btn { flex: 1; border: none; background: none; padding: 8px; color: var(--text-color); cursor: pointer; border-radius: 6px; font-weight: 600; font-size: 0.85rem; transition: all 0.2s; }
                .type-btn.active.add { background: #10b981; color: var(--text-color); box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3); }
                .type-btn.active.reduce { background: #ef4444; color: var(--text-color); box-shadow: 0 4px 12px rgba(239, 68, 68, 0.3); }
            `}</style>
        </div>
    )
}
