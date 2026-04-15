import { supabase } from './supabaseClient'

/** Columns needed for homepage ad slider + public product page */
export const ADVERTISED_PRODUCT_COLUMNS =
  'id,name,price,weight_kg,stock_kg,thumbnail_url,description,is_advertised,is_active,ad_priority,created_at'

/**
 * Fetch active products marked for homepage ads.
 * @param {number} [limit=5]
 * @returns {Promise<{ data: object[], error: Error | null }>}
 */
export async function fetchAdvertisedProducts(limit = 5) {
  const p1 = supabase
    .from('products')
    .select(ADVERTISED_PRODUCT_COLUMNS)
    .eq('is_advertised', true)
    .eq('is_active', true)
    .order('ad_priority', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)

  const p2 = supabase
    .from('groceries')
    .select('id,name,thumbnail_url,description,is_advertised,is_active,ad_priority,created_at,grocery_variants(selling_price,name,unit,stock)')
    .eq('is_advertised', true)
    .eq('is_active', true)
    .order('ad_priority', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)

  const [res1, res2] = await Promise.all([p1, p2])

  if (res1.error && res2.error) return { data: [], error: res1.error }

  const flours = (res1.data || []).map(p => ({
    ...p,
    type: 'flour',
    ad_priority: p.ad_priority || 0
  }))

  const groceries = (res2.data || []).map(g => {
    const variant = g.grocery_variants?.[0]
    return {
      id: g.id,
      name: g.name,
      thumbnail_url: g.thumbnail_url,
      description: g.description,
      is_advertised: g.is_advertised,
      is_active: g.is_active,
      created_at: g.created_at,
      ad_priority: g.ad_priority || 0,
      type: 'grocery',
      price: variant ? variant.selling_price : 0,
      weight_kg: null,
      stock_kg: variant ? variant.stock : 0,
      brand: variant ? variant.name : '',
      unit: variant ? variant.unit : ''
    }
  })

  // Merge and sort
  const combined = [...flours, ...groceries]
    .sort((a, b) => {
      if (b.ad_priority !== a.ad_priority) {
        return b.ad_priority - a.ad_priority
      }
      return new Date(b.created_at) - new Date(a.created_at)
    })
    .slice(0, limit)

  return { data: combined, error: null }
}

/**
 * Subscribe to product row changes (admin toggles, edits).
 * @param {() => void} onChange
 * @returns {() => void} unsubscribe
 */
export function subscribeAdvertisedProducts(onChange) {
  const channel = supabase
    .channel('flourhub-advertised-products')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products' },
      () => onChange?.()
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'groceries' },
      () => onChange?.()
    )
    .subscribe()

  return () => {
    supabase.removeChannel(channel)
  }
}

/**
 * Single product for public /product/:id page.
 * @param {string} id
 */
export async function fetchProductById(id) {
  const { data: flourData, error: flourErr } = await supabase
    .from('products')
    .select(ADVERTISED_PRODUCT_COLUMNS)
    .eq('id', id)
    .maybeSingle()

  if (flourData) {
    return { data: { ...flourData, type: 'flour' }, error: null }
  }

  const { data: groceryData, error: groceryErr } = await supabase
    .from('groceries')
    .select('id,name,thumbnail_url,description,is_advertised,is_active,ad_priority,created_at,grocery_variants(selling_price,name,unit,stock)')
    .eq('id', id)
    .maybeSingle()

  if (groceryData) {
    const variant = groceryData.grocery_variants?.[0]
    return { data: { 
      ...groceryData, 
      type: 'grocery',
      price: variant ? variant.selling_price : 0,
      weight_kg: null, 
      stock_kg: variant ? variant.stock : 0, 
      brand: variant ? variant.name : '',
      unit: variant ? variant.unit : ''
    }, error: null }
  }

  return { data: null, error: flourErr || groceryErr || null }
}
