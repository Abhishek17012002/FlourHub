import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import AdSlider from '../components/AdSlider'
import { fetchAdvertisedProducts, subscribeAdvertisedProducts } from '../lib/advertisedProducts'
import '../styles/landing.css'

export default function Landing() {
    const [isMenuOpen, setIsMenuOpen] = useState(false)
    const [adProducts, setAdProducts] = useState([])
    const [adLoading, setAdLoading] = useState(true)
    const [adError, setAdError] = useState(null)

    useEffect(() => {
        document.body.classList.add('landing-page')
        return () => document.body.classList.remove('landing-page')
    }, [])

    useEffect(() => {
        let cancelled = false

        async function loadAds(isInitial) {
            if (isInitial) {
                setAdLoading(true)
                setAdError(null)
            }
            const { data, error } = await fetchAdvertisedProducts(5)
            if (cancelled) return
            if (error) {
                if (isInitial) {
                    setAdError(error.message || 'Could not load featured products')
                    setAdProducts([])
                }
            } else {
                setAdError(null)
                setAdProducts(data)
            }
            if (isInitial) setAdLoading(false)
        }

        loadAds(true)
        const unsub = subscribeAdvertisedProducts(() => loadAds(false))

        return () => {
            cancelled = true
            unsub()
        }
    }, [])

    return (
        <div className="landing-container">
            {/* Navbar */}
            <nav className="landing-navbar">
                <Logo />

                {/* Mobile Menu Toggle */}
                <button
                    className="mobile-menu-btn"
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    aria-label="Toggle navigation"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {isMenuOpen ? (
                            <>
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            </>
                        ) : (
                            <>
                                <line x1="3" y1="12" x2="21" y2="12"></line>
                                <line x1="3" y1="6" x2="21" y2="6"></line>
                                <line x1="3" y1="18" x2="21" y2="18"></line>
                            </>
                        )}
                    </svg>
                </button>

                <div className={`landing-nav-links ${isMenuOpen ? 'active' : ''}`}>
                    <a href="#how-it-works" className="landing-nav-link" onClick={() => setIsMenuOpen(false)}>How it Works</a>
                    <a href="#profits" className="landing-nav-link" onClick={() => setIsMenuOpen(false)}>Profits</a>
                    <a href="#benefits" className="landing-nav-link" onClick={() => setIsMenuOpen(false)}>Benefits</a>
                    <a href="#why-us" className="landing-nav-link" onClick={() => setIsMenuOpen(false)}>Why Us</a>
                    <Link to="/signup" className="btn-landing-primary mobile-only-btn" onClick={() => setIsMenuOpen(false)}>Get Started</Link>
                </div>
                <div className="desktop-cta">
                    <Link to="/signup" className="btn-landing-primary">Get Started</Link>
                </div>
            </nav>

            <AdSlider products={adProducts} loading={adLoading} error={adError} />

            {/* Hero Section */}
            <section className="landing-hero">
                <div className="hero-content">
                    <h1 className="hero-title">
                        Buy Better.<br />
                        Sell Better.<br />
                        Earn More.
                    </h1>
                    <p className="hero-subtitle">
                        Get trusted flour mill ingredients directly from FlourHub at competitive prices.
                    </p>
                    <div className="hero-actions">
                        <Link to="/login" className="btn-landing-primary">Log in Merchant</Link>
                        <Link to="/admin" className="btn-landing-outline">Login Admin</Link>
                    </div>
                </div>
                <div className="hero-image-container">
                    <img src="/flour-sacks.jpg" alt="Flour sacks in a rustic warehouse" className="hero-image" />
                </div>
            </section>

            {/* Supply Chain Section */}
            <section id="how-it-works" className="landing-section">
                <h2 className="section-title">How FlourHub Supply Chain Works</h2>
                <div className="features-grid">
                    <div className="feature-card">
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                        </div>
                        <h3>Digital Ordering</h3>
                        <p>Streamline your purchasing with our easy-to-use digital catalog and ordering system.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="9" y1="3" x2="9" y2="21" /></svg>
                        </div>
                        <h3>Automated Sourcing</h3>
                        <p>Our intelligent system matches your requirements with the optimal suppliers automatically.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>
                        </div>
                        <h3>Smart Logistics</h3>
                        <p>Track your shipments from the mill to your doorstep with our integrated logistics network.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>
                        </div>
                        <h3>Real-time Delivery</h3>
                        <p>Receive your ingredients exactly when you need them to keep your business running smoothly.</p>
                    </div>
                </div>
            </section>

            {/* Profit Calculator Section */}
            <section id="profits" className="landing-section">
                <div className="profit-calculator-banner">
                    <div className="profit-left">
                        <h2>Merchant Profit Example</h2>
                        <p>See how buying direct impacts your bottom line with typical market rates versus FlourHub pricing.</p>

                        <div className="profit-comparison">
                            <div className="profit-row">
                                <span className="profit-label">Standard Market Cost (per ton)</span>
                                <span className="profit-value strike">₹725.00</span>
                            </div>
                            <div className="profit-row">
                                <span className="profit-label">FlourHub Cost</span>
                                <span className="profit-value highlight">₹640.00</span>
                            </div>
                            <div className="profit-row">
                                <span className="profit-label">Estimated Savings</span>
                                <span className="profit-savings-badge">Save 15%</span>
                            </div>
                        </div>
                    </div>
                    <div className="profit-right">
                        <div className="annual-label">ANNUALIZED MERCHANT PROFIT INCREASE</div>
                        <div className="annual-value">₹12,450+</div>
                        <div className="annual-sub">*Based on average monthly volume of 2 tons</div>
                        <button className="btn-landing-primary btn-calc">Calculate Your Savings</button>
                    </div>
                </div>
            </section>

            {/* Merchant Benefits Section */}
            <section id="benefits" className="landing-section benefits-section">
                <h2 className="section-title">Merchant Benefits</h2>
                <p className="section-subtitle">Discover the advantages of joining our modern grain supply network.</p>

                <div className="features-grid">
                    <div className="feature-card" style={{ textAlign: 'left' }}>
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" /></svg>
                        </div>
                        <h3>Inventory Mgmt</h3>
                        <p>Real-time analytics and alerts help you maintain optimal stock levels without over-ordering.</p>
                    </div>
                    <div className="feature-card" style={{ textAlign: 'left' }}>
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></svg>
                        </div>
                        <h3>Flexible Credit</h3>
                        <p>Access customized financing options built specifically for the needs of flour mills.</p>
                    </div>
                    <div className="feature-card" style={{ textAlign: 'left' }}>
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
                        </div>
                        <h3>Price Protection</h3>
                        <p>Lock in rates and protect your margins against sudden market price fluctuations.</p>
                    </div>
                    <div className="feature-card" style={{ textAlign: 'left' }}>
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                        </div>
                        <h3>Dedicated Support</h3>
                        <p>Get 24/7 assistance from grain industry experts who understand your unique business needs.</p>
                    </div>
                </div>
            </section>

            {/* Why Choose Us */}
            <section id="why-us" className="landing-section">
                <div className="why-header">
                    <div className="titles">
                        <h2 className="section-title">Why Flour Mills Choose FlourHub</h2>
                        <p className="section-subtitle" style={{ margin: 0 }}>Get trusted flour mill ingredients directly from FlourHub at competitive prices.</p>
                    </div>
                    <a href="#" className="link-primary">View All Features <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14m-7-7 7 7-7 7" /></svg></a>
                </div>

                <div className="why-grid">
                    <div className="feature-card">
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                        </div>
                        <h3>Guaranteed Demand</h3>
                        <p>Never worry about finding buyers. We connect you with a vast network of verified purchasers.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2zM18 6h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3" /></svg>
                        </div>
                        <h3>Fast Payments</h3>
                        <p>Improve your cash flow with guaranteed, automated payments upon confirmed delivery.</p>
                    </div>
                    <div className="feature-card">
                        <div className="feature-icon-wrapper">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
                        </div>
                        <h3>Yield Analytics</h3>
                        <p>Optimize your production schedules with AI-driven insights and market forecasting tools.</p>
                    </div>
                </div>
            </section>

            {/* Bottom CTA Array */}
            <div className="landing-cta-banner">
                <h2>Ready to Flourish?</h2>
                <p>Join the thousands of merchants and mills modernizing the grain industry today.</p>
                <div className="cta-actions">
                    <Link to="/signup" className="btn-cta-dark">Start Free Trial</Link>
                    <a href="#contact" className="btn-cta-outline">Speak To Sales</a>
                </div>
            </div>

            {/* Footer */}
            <footer className="landing-footer">
                <div className="footer-grid">
                    <div className="footer-brand">
                        <Logo />
                        <p>Modernizing the global flour supply chain through technology, transparency, and trust.</p>
                    </div>

                    <div className="footer-col">
                        <h4>Platform</h4>
                        <ul className="footer-links">
                            <li><a href="#">Merchant Portal</a></li>
                            <li><a href="#">Mill Dashboard</a></li>
                            <li><a href="#">Logistics Network</a></li>
                            <li><a href="#">API Reference</a></li>
                        </ul>
                    </div>

                    <div className="footer-col">
                        <h4>Company</h4>
                        <ul className="footer-links">
                            <li><a href="#">About Us</a></li>
                            <li><a href="#">Sustainability</a></li>
                            <li><a href="#">Careers</a></li>
                            <li><a href="#">Contact</a></li>
                        </ul>
                    </div>

                    <div className="footer-col">
                        <h4>Newsletter</h4>
                        <p className="newsletter-sub">Get the latest market insights and flour mill news.</p>
                        <form className="newsletter-form" onSubmit={(e) => e.preventDefault()}>
                            <input type="email" placeholder="Email" className="newsletter-input" />
                            <button type="submit" className="btn-newsletter">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>
                            </button>
                        </form>
                    </div>
                </div>

                <div className="footer-bottom">
                    <div>© 2024 FlourHub platform Inc. All rights reserved.</div>
                    <div className="footer-legal">
                        <a href="#">Privacy Policy</a>
                        <a href="#">Terms of Service</a>
                        <a href="#">Cookie Settings</a>
                    </div>
                </div>
            </footer>
        </div>
    )
}
