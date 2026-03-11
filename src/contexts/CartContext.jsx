import { createContext, useContext, useState, useCallback } from 'react'

const CartContext = createContext(null)

const CART_KEY = 'flourhub_cart'

function loadCart() {
    try {
        const saved = sessionStorage.getItem(CART_KEY)
        return saved ? JSON.parse(saved) : []
    } catch {
        return []
    }
}

function saveCart(items) {
    sessionStorage.setItem(CART_KEY, JSON.stringify(items))
}

export function CartProvider({ children }) {
    const [items, setItems] = useState(loadCart)

    const addToCart = useCallback((product, qty = 1, variant = null) => {
        setItems(prev => {
            const itemId = variant ? variant.id : product.id
            const exists = prev.find(i => (variant ? i.grocery_variant_id === variant.id : i.product_id === product.id))

            let next
            if (exists) {
                next = prev.map(i =>
                    (variant ? i.grocery_variant_id === variant.id : i.product_id === product.id)
                        ? { ...i, quantity_kg: Math.min(i.quantity_kg + qty, i.max_stock) }
                        : i
                )
            } else {
                next = [...prev, {
                    product_id: variant ? null : product.id,
                    grocery_variant_id: variant ? variant.id : null,
                    name: variant ? `${product.name} - ${variant.name}` : product.name,
                    thumbnail_url: product.thumbnail_url,
                    unit_price: variant ? variant.selling_price : product.price,
                    weight_kg: variant ? variant.name : product.weight_kg,
                    quantity_kg: qty,
                    max_stock: variant ? variant.stock : product.stock_kg,
                }]
            }
            saveCart(next)
            return next
        })
    }, [])

    const updateQty = useCallback((id, qty, isVariant = false) => {
        setItems(prev => {
            const next = qty <= 0
                ? prev.filter(i => (isVariant ? i.grocery_variant_id !== id : i.product_id !== id))
                : prev.map(i => (isVariant ? i.grocery_variant_id === id : i.product_id === id) ? { ...i, quantity_kg: Math.min(qty, i.max_stock) } : i)
            saveCart(next)
            return next
        })
    }, [])

    const removeFromCart = useCallback((id, isVariant = false) => {
        setItems(prev => {
            const next = prev.filter(i => (isVariant ? i.grocery_variant_id !== id : i.product_id !== id))
            saveCart(next)
            return next
        })
    }, [])

    const clearCart = useCallback(() => {
        sessionStorage.removeItem(CART_KEY)
        setItems([])
    }, [])

    const totalAmount = items.reduce((sum, i) => sum + (i.quantity_kg * i.unit_price), 0)
    const totalItems = items.reduce((sum, i) => sum + i.quantity_kg, 0)

    return (
        <CartContext.Provider value={{
            items,
            addToCart,
            updateQty,
            removeFromCart,
            clearCart,
            totalAmount,
            totalItems,
            itemCount: items.length,
        }}>
            {children}
        </CartContext.Provider>
    )
}

export function useCart() {
    const ctx = useContext(CartContext)
    if (!ctx) throw new Error('useCart must be used within CartProvider')
    return ctx
}
