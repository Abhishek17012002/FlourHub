import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import '../styles/ad-slider.css'

const AUTO_MS = 4500
const PROGRESS_INTERVAL = 30

function formatPrice(n) {
  return `₹${Number(n).toLocaleString('en-IN')}`
}

const slideVariants = {
  enter: (dir) => ({
    x: dir > 0 ? '60%' : '-60%',
    opacity: 0,
    scale: 0.92,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (dir) => ({
    x: dir < 0 ? '60%' : '-60%',
    opacity: 0,
    scale: 0.92,
  }),
}

const contentVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.08 + i * 0.06, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] },
  }),
}

/**
 * Premium full-width hero-style ad banner below the navbar.
 * All slides are uniform height, auto-advances with a progress bar.
 * @param {{ products: object[], loading?: boolean, error?: string | null }} props
 */
export default function AdSlider({ products = [], loading = false, error = null }) {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(0)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const progressRef = useRef(null)

  const count = products.length
  const safeIndex = count ? ((index % count) + count) % count : 0

  const goTo = useCallback(
    (nextIdx, dir) => {
      if (!count) return
      const wrapped = ((nextIdx % count) + count) % count
      setDirection(dir)
      setIndex(wrapped)
      setProgress(0)
    },
    [count]
  )

  const goNext = useCallback(() => {
    if (!count) return
    setDirection(1)
    setIndex((prev) => {
      const cur = ((prev % count) + count) % count
      return (cur + 1) % count
    })
    setProgress(0)
  }, [count])

  const goPrev = useCallback(() => {
    if (!count) return
    setDirection(-1)
    setIndex((prev) => {
      const cur = ((prev % count) + count) % count
      return (cur - 1 + count) % count
    })
    setProgress(0)
  }, [count])

  useEffect(() => {
    setIndex(0)
    setDirection(0)
    setProgress(0)
  }, [count])

  // Auto-advance with smooth progress bar
  useEffect(() => {
    if (count <= 1 || paused || loading) {
      if (progressRef.current) clearInterval(progressRef.current)
      return
    }

    progressRef.current = setInterval(() => {
      setProgress((prev) => {
        const next = prev + (PROGRESS_INTERVAL / AUTO_MS) * 100
        if (next >= 100) {
          goNext()
          return 0
        }
        return next
      })
    }, PROGRESS_INTERVAL)

    return () => {
      if (progressRef.current) clearInterval(progressRef.current)
    }
  }, [count, paused, loading, goNext])

  const current = useMemo(() => products[safeIndex], [products, safeIndex])

  // Type-specific helpers
  const getTypeLabel = (item) => {
    if (item.type === 'grocery') return 'Premium Grocery'
    return 'Fresh Flour'
  }

  const getTypeIcon = (item) => {
    if (item.type === 'grocery') return '📦'
    return '🌾'
  }

  if (loading) {
    return (
      <section className="ad-slider ad-slider--outer" aria-busy="true" aria-label="Featured products loading">
        <div className="ad-slider__inner">
          <div className="ad-slider__skeleton">
            <div className="ad-slider__skeleton-shimmer" />
          </div>
        </div>
      </section>
    )
  }

  if (error || !count || !current) {
    return null
  }

  return (
    <section
      className="ad-slider ad-slider--outer"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured products"
    >
      <div className="ad-slider__inner">
        <div className="ad-slider__viewport">
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={current.id}
              className="ad-slider__motion"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.5 }}
            >
              <Link to={`/product/${current.id}`} className="ad-slider__slide-link">
                {/* Full background image */}
                <div className="ad-slider__bg">
                  {current.thumbnail_url ? (
                    <img
                      src={current.thumbnail_url}
                      alt={current.name}
                      className="ad-slider__bg-img"
                      loading="eager"
                      decoding="async"
                    />
                  ) : (
                    <div className="ad-slider__bg-img ad-slider__bg-img--placeholder" aria-hidden>
                      <span>{getTypeIcon(current)}</span>
                    </div>
                  )}
                  <div className="ad-slider__gradient" aria-hidden />
                </div>

                {/* Content overlay */}
                <div className="ad-slider__content">
                  <motion.div
                    className="ad-slider__badge-row"
                    custom={0}
                    variants={contentVariants}
                    initial="hidden"
                    animate="visible"
                  >
                    <span className="ad-slider__type-badge">
                      {getTypeIcon(current)} {getTypeLabel(current)}
                    </span>
                    <span className="ad-slider__featured-badge">⭐ Featured</span>
                  </motion.div>

                  <motion.h2
                    className="ad-slider__title"
                    custom={1}
                    variants={contentVariants}
                    initial="hidden"
                    animate="visible"
                  >
                    {current.name}
                  </motion.h2>

                  {current.description && (
                    <motion.p
                      className="ad-slider__desc"
                      custom={2}
                      variants={contentVariants}
                      initial="hidden"
                      animate="visible"
                    >
                      {current.description.length > 90
                        ? current.description.slice(0, 90) + '…'
                        : current.description}
                    </motion.p>
                  )}

                  <motion.div
                    className="ad-slider__price-row"
                    custom={3}
                    variants={contentVariants}
                    initial="hidden"
                    animate="visible"
                  >
                    <span className="ad-slider__price">{formatPrice(current.price)}</span>
                    <span className="ad-slider__unit">
                      {current.type === 'flour' ? '/ kg' : current.unit ? `/ ${current.unit}` : ''}
                    </span>
                    {current.type === 'flour' && current.weight_kg != null && (
                      <span className="ad-slider__pack">{current.weight_kg} kg pack</span>
                    )}
                    {current.type === 'grocery' && current.brand && (
                      <span className="ad-slider__pack">{current.brand}</span>
                    )}
                  </motion.div>

                  <motion.div
                    className="ad-slider__cta-row"
                    custom={4}
                    variants={contentVariants}
                    initial="hidden"
                    animate="visible"
                  >
                    <span className="ad-slider__cta">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                        <path d="M1 1h4l2.68 13.39a2 2 0 001.99 1.61h9.72a2 2 0 001.99-1.61L23 6H6" />
                      </svg>
                      Shop Now
                    </span>
                    <span className="ad-slider__cta-hint">View Product →</span>
                  </motion.div>
                </div>
              </Link>
            </motion.div>
          </AnimatePresence>

          {/* Navigation Arrows */}
          {count > 1 && (
            <>
              <button
                type="button"
                className="ad-slider__arrow ad-slider__arrow--prev"
                onClick={(e) => { e.preventDefault(); goPrev() }}
                aria-label="Previous slide"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                className="ad-slider__arrow ad-slider__arrow--next"
                onClick={(e) => { e.preventDefault(); goNext() }}
                aria-label="Next slide"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </>
          )}

          {/* Progress Bar */}
          {count > 1 && (
            <div className="ad-slider__progress-track">
              <div className="ad-slider__progress-fill" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>

        {/* Dot Indicators */}
        {count > 1 && (
          <div className="ad-slider__dots" role="tablist" aria-label="Slide indicators">
            {products.map((p, i) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={i === safeIndex}
                className={`ad-slider__dot ${i === safeIndex ? 'ad-slider__dot--active' : ''}`}
                onClick={() => goTo(i, i > safeIndex ? 1 : -1)}
                aria-label={`Go to slide ${i + 1}`}
              >
                <span className="ad-slider__dot-inner" />
              </button>
            ))}
          </div>
        )}

        {/* Slide counter */}
        {count > 1 && (
          <div className="ad-slider__counter">
            <span className="ad-slider__counter-current">{String(safeIndex + 1).padStart(2, '0')}</span>
            <span className="ad-slider__counter-sep">/</span>
            <span className="ad-slider__counter-total">{String(count).padStart(2, '0')}</span>
          </div>
        )}
      </div>
    </section>
  )
}
