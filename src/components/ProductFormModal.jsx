import { useState, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import '../styles/products.css'

const INITIAL_FORM = {
    name: '',
    price: '',
    weight_kg: '',
    stock_kg: '',
    description: '',
}

export default function ProductFormModal({ product, onClose, onSaved }) {
    const isEdit = !!product
    const [form, setForm] = useState(
        isEdit
            ? {
                name: product.name,
                price: String(product.price),
                weight_kg: String(product.weight_kg),
                stock_kg: String(product.stock_kg),
                description: product.description || '',
            }
            : { ...INITIAL_FORM }
    )
    const [thumbnail, setThumbnail] = useState(null)
    const [preview, setPreview] = useState(product?.thumbnail_url || null)
    const [errors, setErrors] = useState({})
    const [saving, setSaving] = useState(false)
    const [uploadProgress, setUploadProgress] = useState(0)
    const fileRef = useRef()

    const updateField = (k, v) => {
        setForm(f => ({ ...f, [k]: v }))
        setErrors(e => ({ ...e, [k]: '' }))
    }

    const handleFileChange = (e) => {
        const file = e.target.files[0]
        if (!file) return
        if (file.size > 5 * 1024 * 1024) {
            setErrors(e => ({ ...e, thumbnail: 'Image must be under 5MB' }))
            return
        }
        setThumbnail(file)
        setPreview(URL.createObjectURL(file))
        setErrors(e => ({ ...e, thumbnail: '' }))
    }

    const validate = () => {
        const e = {}
        if (!form.name.trim()) e.name = 'Product name is required'
        if (!form.price || isNaN(form.price) || Number(form.price) <= 0) e.price = 'Enter a valid price'
        if (!form.weight_kg || isNaN(form.weight_kg) || Number(form.weight_kg) <= 0) e.weight_kg = 'Enter valid weight'
        if (!form.stock_kg || isNaN(form.stock_kg) || Number(form.stock_kg) < 0) e.stock_kg = 'Enter valid stock'
        return e
    }

    const handleSave = async () => {
        const errs = validate()
        if (Object.keys(errs).length) { setErrors(errs); return }

        setSaving(true)
        try {
            let thumbnailUrl = product?.thumbnail_url || null

            // Upload thumbnail if selected
            if (thumbnail) {
                setUploadProgress(30)
                const ext = thumbnail.name.split('.').pop()
                const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
                const { error: uploadErr } = await supabase.storage
                    .from('product-thumbnails')
                    .upload(fileName, thumbnail, { upsert: true })

                if (uploadErr) throw new Error(uploadErr.message)
                setUploadProgress(70)

                const { data: urlData } = supabase.storage
                    .from('product-thumbnails')
                    .getPublicUrl(fileName)
                thumbnailUrl = urlData.publicUrl
                setUploadProgress(90)
            }

            const payload = {
                name: form.name.trim(),
                thumbnail_url: thumbnailUrl,
                price: Number(form.price),
                weight_kg: Number(form.weight_kg),
                stock_kg: Number(form.stock_kg),
                description: form.description.trim() || null,
            }

            if (isEdit) {
                const { error } = await supabase.from('products').update(payload).eq('id', product.id)
                if (error) throw new Error(error.message)
            } else {
                const { error } = await supabase.from('products').insert(payload)
                if (error) throw new Error(error.message)
            }

            setUploadProgress(100)
            onSaved(payload)
        } catch (err) {
            setErrors({ server: err.message })
        } finally {
            setSaving(false)
            setUploadProgress(0)
        }
    }

    return (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="modal-card">
                {/* Header */}
                <div className="modal-header">
                    <h2>{isEdit ? 'Edit Product' : 'Add New Product'}</h2>
                    <button className="modal-close" onClick={onClose} aria-label="Close">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="modal-body">
                    {/* Thumbnail Upload */}
                    <div className="thumbnail-upload-area" onClick={() => fileRef.current?.click()}>
                        {preview ? (
                            <img src={preview} alt="Preview" className="thumbnail-preview" />
                        ) : (
                            <div className="thumbnail-placeholder">
                                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                    <rect x="3" y="3" width="18" height="18" rx="2" />
                                    <circle cx="8.5" cy="8.5" r="1.5" />
                                    <polyline points="21 15 16 10 5 21" />
                                </svg>
                                <p>Click to upload thumbnail</p>
                                <small>JPG, PNG, WebP — max 5MB</small>
                            </div>
                        )}
                        <input
                            ref={fileRef}
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            style={{ display: 'none' }}
                        />
                    </div>
                    {errors.thumbnail && <span className="field-error">{errors.thumbnail}</span>}

                    {/* Form Fields */}
                    <div className="modal-form">
                        <div className="form-row">
                            <div className="form-group">
                                <label>Product Name *</label>
                                <input
                                    type="text"
                                    placeholder="e.g. Whole Wheat Flour"
                                    value={form.name}
                                    onChange={e => updateField('name', e.target.value)}
                                    className={`form-input ${errors.name ? 'input-error' : ''}`}
                                />
                                {errors.name && <span className="field-error">{errors.name}</span>}
                            </div>
                        </div>

                        <div className="form-row form-row--3">
                            <div className="form-group">
                                <label>Price (₹ / kg) *</label>
                                <input
                                    type="number"
                                    placeholder="0.00"
                                    value={form.price}
                                    onChange={e => updateField('price', e.target.value)}
                                    className={`form-input ${errors.price ? 'input-error' : ''}`}
                                    min="0" step="0.01"
                                />
                                {errors.price && <span className="field-error">{errors.price}</span>}
                            </div>
                            <div className="form-group">
                                <label>Pack Weight (kg) *</label>
                                <input
                                    type="number"
                                    placeholder="e.g. 25"
                                    value={form.weight_kg}
                                    onChange={e => updateField('weight_kg', e.target.value)}
                                    className={`form-input ${errors.weight_kg ? 'input-error' : ''}`}
                                    min="0.1" step="0.1"
                                />
                                {errors.weight_kg && <span className="field-error">{errors.weight_kg}</span>}
                            </div>
                            <div className="form-group">
                                <label>Stock (kg) *</label>
                                <input
                                    type="number"
                                    placeholder="e.g. 500"
                                    value={form.stock_kg}
                                    onChange={e => updateField('stock_kg', e.target.value)}
                                    className={`form-input ${errors.stock_kg ? 'input-error' : ''}`}
                                    min="0" step="0.5"
                                />
                                {errors.stock_kg && <span className="field-error">{errors.stock_kg}</span>}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Description</label>
                            <textarea
                                placeholder="Describe the product quality, origin, usage..."
                                value={form.description}
                                onChange={e => updateField('description', e.target.value)}
                                className="form-input form-textarea"
                                rows={3}
                            />
                        </div>

                        {errors.server && (
                            <div className="error-banner">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                {errors.server}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="modal-footer">
                    {uploadProgress > 0 && uploadProgress < 100 && (
                        <div className="upload-progress">
                            <div className="upload-bar" style={{ width: `${uploadProgress}%` }} />
                        </div>
                    )}
                    <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
                    <button className="btn-primary" onClick={handleSave} disabled={saving}>
                        {saving ? <span className="btn-spinner btn-spinner--dark" /> : (isEdit ? 'Save Changes' : 'Add Product')}
                    </button>
                </div>
            </div>
        </div>
    )
}
