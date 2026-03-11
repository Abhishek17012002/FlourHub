import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabaseClient'
import AdminSidebar from '../../components/AdminSidebar'
import DashboardHeader from '../../components/DashboardHeader'
import GroceryFormModal from '../../components/GroceryFormModal'
import GroceryStockModal from '../../components/GroceryStockModal'
import { logAdminAction } from '../../lib/activityLogger'
import '../../styles/dashboard.css'
import '../../styles/products.css'

export default function AdminGroceries() {
    const [groceries, setGroceries] = useState([])
    const [loading, setLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editGrocery, setEditGrocery] = useState(null)
    const [stockModal, setStockModal] = useState({ open: false, variant: null })
    const [toast, setToast] = useState(null)
    const [summary, setSummary] = useState({ total: 0, outOfStock: 0, lowStock: 0 })
    const [deletingId, setDeletingId] = useState(null)
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type })
        setTimeout(() => setToast(null), 3000)
    }

    const fetchData = useCallback(async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('groceries')
            .select(`
                *,
                grocery_variants (*)
            `)
            .order('name')

        if (!error && data) {
            setGroceries(data)

            // Calculate summary
            let total = data.length
            let oos = 0
            let low = 0

            data.forEach(g => {
                g.grocery_variants?.forEach(v => {
                    if (Number(v.stock) <= 0) oos++
                    else if (Number(v.stock) < 10) low++
                })
            })
            setSummary({ total, outOfStock: oos, lowStock: low })
        }
        setLoading(false)
    }, [])

    useEffect(() => { fetchData() }, [fetchData])

    // Real-time: groceries or variants changes
    useEffect(() => {
        const grocSub = supabase
            .channel('admin-groceries')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'groceries' }, fetchData)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'grocery_variants' }, fetchData)
            .subscribe()
        return () => supabase.removeChannel(grocSub)
    }, [fetchData])

    const handleDelete = async (id) => {
        if (deletingId !== id) {
            setDeletingId(id)
            setTimeout(() => setDeletingId(null), 3000)
            return
        }

        const { error } = await supabase.from('groceries').delete().eq('id', id)
        if (error) {
            showToast(error.message, 'error')
        } else {
            const groceryName = groceries.find(g => g.id === id)?.name || 'Unknown Item'
            await logAdminAction('Delete Grocery', `Removed grocery item: ${groceryName}`)
            showToast('Grocery item deleted')
            setDeletingId(null)
            fetchData()
        }
    }

    const [searchTerm, setSearchTerm] = useState('')

    const filteredGroceries = groceries.filter(g =>
        g.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        g.category?.toLowerCase().includes(searchTerm.toLowerCase())
    )

    const toggleActive = async (id, currentStatus) => {
        const { error } = await supabase.from('groceries').update({ is_active: !currentStatus }).eq('id', id)
        if (error) showToast(error.message, 'error')
        else {
            const groceryName = groceries.find(g => g.id === id)?.name || 'Unknown Item'
            await logAdminAction('Toggle Grocery Status', `${!currentStatus ? 'Activated' : 'Hid'} grocery item: ${groceryName}`)
            showToast(`Item ${!currentStatus ? 'activated' : 'hidden'}`)
            fetchData()
        }
    }

    const formatPrice = (n) => `₹${Number(n).toLocaleString('en-IN')}`

    return (
        <div className="dashboard-layout">
            <AdminSidebar
                activeTab="groceries"
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            <main className="dashboard-main">
                <DashboardHeader
                    title="Groceries Management"
                    subtitle="Manage your business inventory with precision"
                    onMenuClick={() => setIsSidebarOpen(true)}
                >
                    <button className="btn-primary" onClick={() => { setEditGrocery(null); setIsModalOpen(true); }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        Add Grocery
                    </button>
                </DashboardHeader>

                {/* KPI Cards */}
                <div className="stats-grid-redesign">
                    <div className="stat-card-business">
                        <div className="stat-icon-wrap blue">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 01-8 0" /></svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-val">{summary.total}</span>
                            <span className="stat-lab">TOTAL PRODUCTS</span>
                        </div>
                    </div>
                    <div className="stat-card-business">
                        <div className="stat-icon-wrap green">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-val">{groceries.filter(g => g.is_active).length}</span>
                            <span className="stat-lab">ACTIVE</span>
                        </div>
                    </div>
                    <div className="stat-card-business">
                        <div className="stat-icon-wrap amber">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-val">{summary.lowStock}</span>
                            <span className="stat-lab">LOW STOCK</span>
                        </div>
                    </div>
                    <div className="stat-card-business">
                        <div className="stat-icon-wrap red">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
                        </div>
                        <div className="stat-content">
                            <span className="stat-val">{summary.outOfStock}</span>
                            <span className="stat-lab">OUT OF STOCK</span>
                        </div>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="search-container-business">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="search-icon-svg">
                        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        className="search-input-business"
                        placeholder="Search products..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Grid Content */}
                {loading ? (
                    <div className="loading-grid-wrap"><div className="spinner" /></div>
                ) : filteredGroceries.length === 0 ? (
                    <div className="empty-state-business">
                        <div className="empty-icon-business">🌱</div>
                        <p>No groceries found matching your search.</p>
                    </div>
                ) : (
                    <div className="grocery-grid-business">
                        {filteredGroceries.map(item => {
                            const mainVariant = item.grocery_variants?.[0]
                            const totalStock = item.grocery_variants?.reduce((sum, v) => sum + v.stock, 0) || 0
                            const isLowStock = totalStock < 50 // Example threshold for the bar color

                            return (
                                <div key={item.id} className="grocery-card-business">
                                    <div className="card-thumb-wrap">
                                        {item.thumbnail_url ? (
                                            <img src={item.thumbnail_url} alt={item.name} className="card-thumb-img" />
                                        ) : (
                                            <div className="card-thumb-placeholder">📦</div>
                                        )}
                                    </div>
                                    <div className="card-body-business">
                                        <h3 className="card-title-business">{item.name}</h3>
                                        <div className="card-price-row">
                                            <span className="card-price-text">
                                                {formatPrice(mainVariant?.selling_price || 0)}<small>/kg</small>
                                            </span>
                                            <span className="card-pack-badge">Pack: 1kg</span>
                                        </div>

                                        <div className="stock-info-business">
                                            <div className="stock-labels">
                                                <span>Stock</span>
                                                <span>{totalStock}kg</span>
                                            </div>
                                            <div className="stock-bar-bg">
                                                <div
                                                    className={`stock-bar-fill ${totalStock <= 0 ? 'red' : isLowStock ? 'amber' : 'green'}`}
                                                    style={{ width: `${Math.min((totalStock / 200) * 100, 100)}%` }}
                                                />
                                            </div>
                                        </div>

                                        <p className="card-desc-business">{item.description || 'No description provided.'}</p>

                                        <div className="card-actions-business">
                                            <button
                                                className={`icon-action-btn ${!item.is_active ? 'hidden' : ''}`}
                                                title={item.is_active ? 'Hide' : 'Show'}
                                                onClick={() => toggleActive(item.id, item.is_active)}
                                            >
                                                {item.is_active ? (
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                                ) : (
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                                                )}
                                            </button>
                                            <button className="edit-action-btn" onClick={() => { setEditGrocery(item); setIsModalOpen(true); }}>
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                                                Edit
                                            </button>
                                            <button
                                                className={`delete-action-btn ${deletingId === item.id ? 'confirming' : ''}`}
                                                onClick={() => handleDelete(item.id)}
                                            >
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                    {deletingId === item.id ? (
                                                        <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                                                    ) : (
                                                        <><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2" /></>
                                                    )}
                                                </svg>
                                                {deletingId === item.id ? 'Confirm?' : 'Delete'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                )}

                {isModalOpen && (
                    <GroceryFormModal
                        grocery={editGrocery}
                        onClose={() => setIsModalOpen(false)}
                        onSaved={(savedData) => {
                            setIsModalOpen(false);
                            fetchData();
                            const action = editGrocery ? 'Edit Grocery' : 'Add Grocery'
                            const details = editGrocery
                                ? `Updated details for grocery: ${savedData?.name || 'Unknown'}`
                                : `Created new grocery item: ${savedData?.name || 'Unknown'}`
                            logAdminAction(action, details)
                            showToast(editGrocery ? 'Updated successfully' : 'Created successfully');
                        }}
                    />
                )}

                {stockModal.open && (
                    <GroceryStockModal
                        variant={stockModal.variant}
                        onClose={() => setStockModal({ open: false, variant: null })}
                        onSaved={() => { setStockModal({ open: false, variant: null }); fetchData(); showToast('Stock adjusted'); }}
                    />
                )}

                {toast && (
                    <div className={`page-toast ${toast.type === 'error' ? 'page-toast--error' : ''}`}>
                        {toast.type !== 'error' ? '✅' : '❌'} {toast.msg}
                    </div>
                )}
            </main>

            <style>{`
                .stats-grid-redesign {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 20px;
                    margin-bottom: 24px;
                }
                @media (max-width: 1024px) { .stats-grid-redesign { grid-template-columns: repeat(2, 1fr); } }
                @media (max-width: 640px) { .stats-grid-redesign { grid-template-columns: 1fr; } }

                .stat-card-business {
                    background: var(--card-bg);
                    backdrop-filter: blur(10px);
                    border: 1px solid var(--card-bg);
                    border-radius: 12px;
                    padding: 20px;
                    display: flex;
                    align-items: center;
                    gap: 16px;
                }
                .stat-icon-wrap {
                    width: 44px;
                    height: 44px;
                    border-radius: 10px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    background: var(--card-bg);
                }
                .stat-icon-wrap.blue { color: #3b82f6; background: var(--border-color); }
                .stat-icon-wrap.green { color: #10b981; background: rgba(16, 185, 129, 0.1); }
                .stat-icon-wrap.amber { color: #f59e0b; background: rgba(245, 158, 11, 0.1); }
                .stat-icon-wrap.red { color: #ef4444; background: rgba(239, 68, 68, 0.1); }

                .stat-content { display: flex; flex-direction: column; }
                .stat-val { font-size: 1.5rem; font-weight: 700; color: var(--text-color); line-height: 1; }
                .stat-lab { font-size: 0.65rem; font-weight: 700; color: var(--text-color); margin-top: 4px; letter-spacing: 0.05em; }

                .search-container-business {
                    position: relative;
                    margin-bottom: 30px;
                }
                .search-icon-svg {
                    position: absolute;
                    left: 16px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: var(--text-color);
                    pointer-events: none;
                }
                .search-input-business {
                    width: 100%;
                    background: var(--card-bg);
                    border: 1px solid var(--card-bg);
                    border-radius: 12px;
                    padding: 14px 14px 14px 48px;
                    color: var(--text-color);
                    font-size: 0.95rem;
                    transition: all 0.2s;
                }
                .search-input-business:focus {
                    outline: none;
                    border-color: rgba(59, 130, 246, 0.4);
                    background: var(--card-bg);
                }

                .grocery-grid-business {
                    display: grid;
                    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
                    gap: 24px;
                }
                .grocery-card-business {
                    background: var(--card-bg);
                    border: 1px solid var(--card-bg);
                    border-radius: 16px;
                    overflow: hidden;
                    transition: transform 0.2s, box-shadow 0.2s;
                }
                .grocery-card-business:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 12px 24px -10px rgba(0, 0, 0, 0.5);
                    border-color: var(--border-color);
                }

                .card-thumb-wrap { width: 100%; aspect-ratio: 16/10; background: #000; overflow: hidden; }
                .card-thumb-img { width: 100%; height: 100%; object-fit: cover; }
                .card-thumb-placeholder { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 2.5rem; background: var(--border-color); }

                .card-body-business { padding: 20px; }
                .card-title-business { font-size: 1.1rem; font-weight: 700; color: var(--text-color); margin: 0 0 12px 0; }
                .card-price-row { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
                .card-price-text { color: #f59e0b; font-weight: 700; font-size: 1.1rem; }
                .card-price-text small { font-size: 0.75rem; color: var(--text-color); margin-left: 2px; }
                .card-pack-badge { font-size: 0.7rem; background: var(--card-bg); color: var(--text-color); padding: 4px 10px; border-radius: 6px; font-weight: 600; }

                .stock-info-business { margin-bottom: 16px; }
                .stock-labels { display: flex; justify-content: space-between; font-size: 0.75rem; font-weight: 600; color: var(--text-color); margin-bottom: 6px; }
                .stock-labels span:last-child { color: var(--text-color); }
                .stock-bar-bg { height: 4px; background: var(--card-bg); border-radius: 2px; overflow: hidden; }
                .stock-bar-fill { height: 100%; transition: width 0.3s ease; }
                .stock-bar-fill.green { background: #10b981; }
                .stock-bar-fill.amber { background: #f59e0b; }
                .stock-bar-fill.red { background: #ef4444; }

                .card-desc-business { 
                    font-size: 0.85rem; color: var(--text-color); line-height: 1.5; height: 38px;
                    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
                    margin-bottom: 20px;
                }

                .card-actions-business { display: grid; grid-template-columns: 44px 1fr 1fr; gap: 10px; }
                .icon-action-btn { 
                    height: 40px; border-radius: 8px; border: 1px solid var(--card-bg); 
                    background: var(--card-bg); color: var(--text-color); cursor: pointer; transition: all 0.2s;
                }
                .icon-action-btn:hover { background: var(--border-color); color: var(--text-color); }
                .icon-action-btn.hidden { color: #ef4444; background: rgba(239, 68, 68, 0.05); }

                .edit-action-btn, .delete-action-btn {
                    height: 40px; border-radius: 8px; border: none; font-size: 0.85rem; font-weight: 700;
                    display: flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer; transition: all 0.2s;
                }
                .edit-action-btn { background: var(--border-color); color: #3b82f6; border: 1px solid rgba(59, 130, 246, 0.2); }
                .edit-action-btn:hover { background: #2563eb; color: var(--text-color); }
                .delete-action-btn { background: rgba(239, 68, 68, 0.1); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.2); }
                .delete-action-btn:hover { background: #dc2626; color: var(--text-color); }
                .delete-action-btn.confirming { background: #ef4444; color: var(--text-color); border-color: #ef4444; animation: pulse 1.5s infinite; }
                
                @keyframes pulse {
                    0% { transform: scale(1); }
                    50% { transform: scale(1.05); }
                    100% { transform: scale(1); }
                }

                .page-toast {
                    position: fixed;
                    bottom: 24px;
                    right: 24px;
                    background: #10b981;
                    color: var(--text-color);
                    padding: 12px 24px;
                    border-radius: 12px;
                    font-weight: 700;
                    box-shadow: 0 10px 25px var(--border-color);
                    z-index: 10000;
                    animation: slideIn 0.3s ease;
                }
                .page-toast--error { background: #ef4444; }
                @keyframes slideIn { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

                .empty-state-business { text-align: center; padding: 60px 0; color: var(--text-color); }
                .empty-icon-business { font-size: 3rem; margin-bottom: 16px; opacity: 0.5; }
                .loading-grid-wrap { padding: 80px 0; display: flex; justify-content: center; }
            `}</style>
        </div>
    )
}
