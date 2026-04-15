import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Logo from '../components/Logo'
import { fetchProductById } from '../lib/advertisedProducts'
import '../styles/product-public.css'

function formatPrice(n) {
  return `₹${Number(n).toLocaleString('en-IN')}`
}

export default function ProductPublic() {
  const { id } = useParams()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    document.body.classList.add('landing-page')
    return () => document.body.classList.remove('landing-page')
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      const { data, error: err } = await fetchProductById(id)
      if (cancelled) return
      if (err) {
        setError(err.message || 'Something went wrong')
        setProduct(null)
      } else if (!data) {
        setError(null)
        setProduct(null)
      } else {
        setProduct(data)
      }
      setLoading(false)
    }
    if (id) load()
    return () => {
      cancelled = true
    }
  }, [id])

  return (
    <div className="product-public">
      <header className="product-public__nav">
        <Logo />
        <Link to="/" className="product-public__back">
          ← Back to home
        </Link>
      </header>

      <main className="product-public__main">
        {loading && (
          <div className="product-public__state">
            <div className="product-public__spinner" />
            <p>Loading product…</p>
          </div>
        )}

        {!loading && error && (
          <div className="product-public__state product-public__state--error">
            <p>{error}</p>
            <Link to="/" className="product-public__btn product-public__btn--primary">
              Go home
            </Link>
          </div>
        )}

        {!loading && !error && !product && (
          <div className="product-public__state">
            <h1>Product not found</h1>
            <p>This product may have been removed.</p>
            <Link to="/" className="product-public__btn product-public__btn--primary">
              Go home
            </Link>
          </div>
        )}

        {!loading && product && (
          <article className="product-public__card">
            <div className="product-public__media">
              {product.thumbnail_url ? (
                <img src={product.thumbnail_url} alt={product.name} loading="eager" />
              ) : (
                <div className="product-public__placeholder" aria-hidden>
                  {product.type === 'grocery' ? '📦' : '🌾'}
                </div>
              )}
            </div>
            <div className="product-public__body">
              <h1 className="product-public__title">{product.name}</h1>
              <div className="product-public__meta">
                <span className="product-public__price">{formatPrice(product.price)}</span>
                <span className="product-public__per">
                  {product.type === 'flour' ? '/ kg' : (product.unit ? `/ ${product.unit}` : '')}
                </span>
                {product.type === 'flour' && product.weight_kg != null && (
                  <span className="product-public__badge">{product.weight_kg} kg pack</span>
                )}
                {product.type === 'grocery' && product.brand && (
                  <span className="product-public__badge">{product.brand}</span>
                )}
              </div>
              {product.description && <p className="product-public__desc">{product.description}</p>}
              <div className="product-public__actions">
                <Link to="/login" className="product-public__btn product-public__btn--primary">
                  Log in to shop
                </Link>
                <Link to="/signup" className="product-public__btn product-public__btn--outline">
                  Create merchant account
                </Link>
              </div>
            </div>
          </article>
        )}
      </main>
    </div>
  )
}
