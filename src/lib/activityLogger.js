import { supabase } from './supabaseClient'

/**
 * Logs an admin action to the public.admin_activity_log table.
 * @param {string} action - The action performed (e.g., 'Update Product')
 * @param {string} details - Additional information about the action
 */
export async function logAdminAction(action, details = '') {
    try {
        const { error } = await supabase
            .from('admin_activity_log')
            .insert({
                action,
                details
            })

        if (error) {
            console.error('Failed to log admin activity:', error.message)
        }
    } catch (err) {
        console.error('Error logging admin activity:', err)
    }
}
