import { useState, useRef, useMemo } from 'react'
import { supabase } from '../lib/supabaseClient'

const CATEGORIES = ['Grains', 'Pulses', 'Oil & Ghee', 'Spices', 'Flours', 'Dairy', 'Snacks', 'Beverages', 'Personal Care', 'Household']
const UNITS = ['kg', 'grams', 'litres', 'ml', 'pieces']
const QUALITIES = ['Premium', 'Standard', 'Economy', 'Custom']

export default function GroceryFormModal({ grocery, onClose, onSaved }) {
    const [name, setName] = useState(grocery?.name || '')
    const [description, setDescription] = useState(grocery?.description || '')
    const [category, setCategory] = useState(grocery?.category || CATEGORIES[0])
    const [thumbnailUrl, setThumbnailUrl] = useState(grocery?.thumbnail_url || '')
    const [costPrice, setCostPrice] = useState('')
    const [sellingPrice, setSellingPrice] = useState('')
    const [unit, setUnit] = useState('kg')
    const [initialStock, setInitialStock] = useState('0')
    const [selectedQualities, setSelectedQualities] = useState(['Standard'])

    const [isSaving, setIsSaving] = useState(false)
    const [isUploading, setIsUploading] = useState(false)
    const [error, setError] = useState('')
    const fileInputRef = useRef(null)

    const profitMargin = useMemo(() => {
        const c = parseFloat(costPrice)
        const s = parseFloat(sellingPrice)
        if (!c || !s || c <= 0) return 0
        return (((s - c) / c) * 100).toFixed(1)
    }, [costPrice, sellingPrice])

    const isValid = name && category && costPrice > 0 && sellingPrice > 0 && selectedQualities.length > 0 && initialStock >= 0

    const handleToggleQuality = (q) => {
        setSelectedQualities(prev =>
            prev.includes(q) ? prev.filter(item => item !== q) : [...prev, q]
        )
    }

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (file.size > 2 * 1024 * 1024) {
            setError('Image must be less than 2MB')
            return
        }

        setIsUploading(true)
        setError('')

        try {
            const fileExt = file.name.split('.').pop()
            const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`
            const filePath = `groceries/${fileName}`

            const { error: uploadError } = await supabase.storage
                .from('public-assets')
                .upload(filePath, file, { upsert: true })

            if (uploadError) throw uploadError

            const { data: { publicUrl } } = supabase.storage
                .from('public-assets')
                .getPublicUrl(filePath)

            setThumbnailUrl(publicUrl)
        } catch (err) {
            console.error('Upload Error:', err)
            setError('Failed to upload image.')
        } finally {
            setIsUploading(false)
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!isValid) return

        setIsSaving(true)
        setError('')

        try {
            // 1. Save Grocery Item
            const groceryData = {
                name,
                description,
                category,
                thumbnail_url: thumbnailUrl,
                updated_at: new Date()
            }

            let groceryId = grocery?.id
            if (groceryId) {
                const { error: gErr } = await supabase.from('groceries').update(groceryData).eq('id', groceryId)
                if (gErr) throw gErr
            } else {
                const { data: newG, error: gErr } = await supabase.from('groceries').insert([groceryData]).select().single()
                if (gErr) throw gErr
                groceryId = newG.id
            }

            // 2. Automated Variant Creation
            const variantPromises = selectedQualities.map(q => {
                const vData = {
                    grocery_id: groceryId,
                    name: `${q} (${unit})`,
                    cost_price: Number(costPrice),
                    selling_price: Number(sellingPrice),
                    stock: Number(initialStock),
                    updated_at: new Date()
                }
                return supabase.from('grocery_variants').insert([vData])
            })

            const results = await Promise.all(variantPromises)
            const firstErr = results.find(r => r.error)
            if (firstErr) throw firstErr.error

            onSaved(groceryData)
        } catch (err) {
            setError(err.message)
        } finally {
            setIsSaving(false)
        }
    }

    return (
        <div className="modal-overlay">
            <div className="modal-content modal-content--wide glass-card">
                <div className="modal-header">
                    <h2>{grocery ? 'Edit Grocery' : 'Add New Grocery'}</h2>
                    <button className="modal-close" onClick={onClose} type="button">×</button>
                </div>

                <form onSubmit={handleSubmit} className="modal-body">
                    <div className="form-layout">
                        {/* Left: Image Upload */}
                        <div className="form-column">
                            <label className="field-label">Thumbnail Preview</label>
                            <div
                                className={`upload-zone ${!thumbnailUrl ? 'empty' : ''}`}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                {isUploading ? (
                                    <div className="spinner" />
                                ) : thumbnailUrl ? (
                                    <img src={thumbnailUrl} alt="Preview" className="img-preview" />
                                ) : (
                                    <div className="upload-placeholder">
                                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                                            <circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
                                        </svg>
                                        <span>Click to upload thumbnail</span>
                                    </div>
                                )}
                                <input type="file" ref={fileInputRef} hidden accept="image/*" onChange={handleImageUpload} />
                            </div>
                            <div className="form-group" style={{ marginTop: '20px' }}>
                                <label className="field-label">Description (Optional)</label>
                                <textarea
                                    className="form-input"
                                    rows={4}
                                    placeholder="Enter item details..."
                                    value={description}
                                    onChange={e => setDescription(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Right: Form Fields */}
                        <div className="form-column">
                            <div className="form-grid">
                                <div className="form-group">
                                    <label className="field-label">Item Name</label>
                                    <input
                                        className="form-input"
                                        required
                                        value={name}
                                        onChange={e => setName(e.target.value)}
                                        placeholder="e.g. Basmati Rice"
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="field-label">Category</label>
                                    <select
                                        className="form-input"
                                        value={category}
                                        onChange={e => setCategory(e.target.value)}
                                    >
                                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="form-grid-three">
                                <div className="form-group">
                                    <label className="field-label">Cost Price (₹)</label>
                                    <input
                                        type="number"
                                        className="form-input"
                                        required
                                        min="0"
                                        step="0.01"
                                        value={costPrice}
                                        onChange={e => setCostPrice(e.target.value)}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="field-label">Selling Price (₹)</label>
                                    <div className="price-input-wrapper">
                                        <input
                                            type="number"
                                            className="form-input"
                                            required
                                            min="0"
                                            step="0.01"
                                            value={sellingPrice}
                                            onChange={e => setSellingPrice(e.target.value)}
                                        />
                                        {profitMargin > 0 && (
                                            <span className={`margin-badge ${profitMargin > 15 ? 'good' : 'warning'}`}>
                                                {profitMargin}% Margin
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="field-label">Base Unit</label>
                                    <select className="form-input" value={unit} onChange={e => setUnit(e.target.value)}>
                                        {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="field-label">Select Qualities (Autocreates Variants)</label>
                                <div className="chip-grid">
                                    {QUALITIES.map(q => (
                                        <button
                                            key={q}
                                            type="button"
                                            className={`chip ${selectedQualities.includes(q) ? 'active' : ''}`}
                                            onClick={() => handleToggleQuality(q)}
                                        >
                                            {q}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="field-label">Initial Stock ({unit})</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    required
                                    min="0"
                                    value={initialStock}
                                    onChange={e => setInitialStock(e.target.value)}
                                />
                            </div>

                            {error && <div className="error-text">⚠️ {error}</div>}
                        </div>
                    </div>

                    <div className="modal-actions-redesign">
                        <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
                        <button
                            type="submit"
                            className="btn-business"
                            disabled={!isValid || isSaving || isUploading}
                        >
                            {isSaving ? 'Processing...' : grocery ? 'Update Grocery' : 'Create Grocery Item'}
                        </button>
                    </div>
                </form>
            </div>

            <style>{`
                .glass-card {
                    background: rgba(18, 18, 22, 0.85);
                    backdrop-filter: blur(20px);
                    border: 1px solid var(--border-color);
                    border-radius: 20px;
                    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
                }
                .form-layout {
                    display: grid;
                    grid-template-columns: 280px 1fr;
                    gap: 32px;
                    padding: 8px;
                }
                @media (max-width: 768px) {
                    .form-layout { grid-template-columns: 1fr; }
                    .modal-content--wide { width: 95%; height: 90vh; overflow-y: auto; }
                }
                .field-label {
                    display: block;
                    font-size: 0.75rem;
                    font-weight: 600;
                    color: var(--text-color);
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                    margin-bottom: 8px;
                }
                .upload-zone {
                    width: 100%;
                    aspect-ratio: 1;
                    border-radius: 16px;
                    border: 2px dashed var(--border-color);
                    background: rgba(255, 255, 255, 0.02);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    overflow: hidden;
                    transition: all 0.2s ease;
                }
                .upload-zone:hover {
                    border-color: #fbbf24;
                    background: rgba(251, 191, 36, 0.05);
                }
                .img-preview { width: 100%; height: 100%; object-fit: cover; }
                .upload-placeholder {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 12px;
                    color: rgba(255, 255, 255, 0.3);
                    font-size: 0.8rem;
                }
                .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
                .form-grid-three { display: grid; grid-template-columns: 1fr 1.2fr 120px; gap: 16px; margin-top: 20px; }
                
                .form-input {
                    width: 100%;
                    background: var(--card-bg);
                    border: 1px solid var(--border-color);
                    border-radius: 10px;
                    padding: 12px 14px;
                    color: var(--text-color);
                    font-size: 0.95rem;
                    transition: border-color 0.2s;
                }
                .form-input:focus {
                    outline: none;
                    border-color: #fbbf24;
                    background: var(--card-bg);
                }
                .price-input-wrapper { position: relative; }
                .margin-badge {
                    position: absolute;
                    bottom: -22px;
                    left: 2px;
                    font-size: 0.65rem;
                    font-weight: 700;
                    text-transform: uppercase;
                }
                .margin-badge.good { color: #10b981; }
                .margin-badge.warning { color: #f59e0b; }

                .chip-grid {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 10px;
                    margin-top: 4px;
                }
                .chip {
                    padding: 8px 16px;
                    border-radius: 30px;
                    background: var(--card-bg);
                    border: 1px solid var(--border-color);
                    color: var(--text-color);
                    font-size: 0.85rem;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .chip:hover { background: var(--border-color); }
                .chip.active {
                    background: #fbbf24;
                    color: var(--text-color);
                    border-color: #fbbf24;
                    font-weight: 700;
                }

                .error-text { color: #f87171; font-size: 0.85rem; margin-top: 16px; font-weight: 500; }

                .modal-actions-redesign {
                    display: flex;
                    justify-content: flex-end;
                    gap: 16px;
                    margin-top: 40px;
                    padding-top: 24px;
                    border-top: 1px solid var(--border-color);
                }
                .btn-business {
                    background: #fbbf24;
                    color: var(--text-color);
                    border: none;
                    border-radius: 12px;
                    padding: 12px 28px;
                    font-weight: 700;
                    font-size: 0.95rem;
                    cursor: pointer;
                    transition: all 0.2s;
                }
                .btn-business:disabled { opacity: 0.4; cursor: not-allowed; }
                .btn-business:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 10px 20px -5px rgba(251, 191, 36, 0.4); }
                
                .btn-ghost {
                    background: transparent;
                    color: var(--text-color);
                    border: none;
                    font-weight: 600;
                    cursor: pointer;
                }
                .btn-ghost:hover { color: var(--text-color); }
            `}</style>
        </div>
    )
}
