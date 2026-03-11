import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import bcrypt from 'bcryptjs'
import { supabase } from '../lib/supabaseClient'

const AuthContext = createContext(null)

const SESSION_KEY = 'flourhub_session'

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [role, setRole] = useState(null)
    const [merchantProfile, setMerchantProfile] = useState(null)
    const [loading, setLoading] = useState(true)

    // Restore session from localStorage
    useEffect(() => {
        try {
            const saved = localStorage.getItem(SESSION_KEY)
            if (saved) {
                const session = JSON.parse(saved)
                setUser(session.user)
                setRole(session.role)
                setMerchantProfile(session.merchantProfile || null)
            }
        } catch {
            localStorage.removeItem(SESSION_KEY)
        } finally {
            setLoading(false)
        }
    }, [])

    const persistSession = useCallback((userData, userRole, profile = null) => {
        const session = { user: userData, role: userRole, merchantProfile: profile }
        localStorage.setItem(SESSION_KEY, JSON.stringify(session))
        setUser(userData)
        setRole(userRole)
        setMerchantProfile(profile)
    }, [])

    // -------------------------------
    // MERCHANT SIGNUP
    // -------------------------------
    const signupMerchant = useCallback(async ({ fullName, shopName, shopAddress, phone, pin }) => {
        // Validation
        if (!fullName?.trim()) return { error: 'Full name is required' }
        if (!shopName?.trim()) return { error: 'Shop name is required' }
        if (!shopAddress?.trim()) return { error: 'Shop address is required' }
        if (!phone?.trim()) return { error: 'Phone number is required' }
        if (!/^\d{10}$/.test(phone.trim())) return { error: 'Phone must be exactly 10 digits' }
        if (!pin || pin.length !== 5) return { error: 'PIN must be exactly 5 digits' }
        if (!/^\d{5}$/.test(pin)) return { error: 'PIN must contain only digits' }

        // Check if phone already exists
        const { data: existing } = await supabase
            .from('users')
            .select('id')
            .eq('phone', phone.trim())
            .maybeSingle()

        if (existing) return { error: 'This phone number is already registered' }

        // Hash PIN
        const salt = await bcrypt.genSalt(10)
        const pinHash = await bcrypt.hash(pin, salt)

        // Insert user
        const { data: newUser, error: userErr } = await supabase
            .from('users')
            .insert({
                phone: phone.trim(),
                full_name: fullName.trim(),
                pin_hash: pinHash,
                role: 'merchant',
            })
            .select()
            .single()

        if (userErr) return { error: userErr.message }

        // Insert merchant profile
        const { data: newMerchant, error: merchantErr } = await supabase
            .from('merchants')
            .insert({
                user_id: newUser.id,
                shop_name: shopName.trim(),
                shop_address: shopAddress.trim(),
            })
            .select()
            .single()

        if (merchantErr) return { error: merchantErr.message }

        persistSession(newUser, 'merchant', newMerchant)
        return { success: true }
    }, [persistSession])

    // -------------------------------
    // MERCHANT LOGIN
    // -------------------------------
    const loginMerchant = useCallback(async ({ phone, pin }) => {
        if (!phone?.trim()) return { error: 'Phone number is required' }
        if (!pin || pin.length !== 5) return { error: 'PIN must be exactly 5 digits' }

        const { data: userData, error: fetchErr } = await supabase
            .from('users')
            .select('*')
            .eq('phone', phone.trim())
            .eq('role', 'merchant')
            .maybeSingle()

        if (fetchErr) return { error: fetchErr.message }
        if (!userData) return { error: 'No merchant account found with this phone number' }

        const pinMatch = await bcrypt.compare(pin, userData.pin_hash)
        if (!pinMatch) return { error: 'Incorrect PIN. Please try again.' }

        // Get merchant profile
        const { data: profile } = await supabase
            .from('merchants')
            .select('*')
            .eq('user_id', userData.id)
            .single()

        persistSession(userData, 'merchant', profile)
        return { success: true }
    }, [persistSession])

    // -------------------------------
    // ADMIN LOGIN
    // -------------------------------
    const loginAdmin = useCallback(async ({ username, password }) => {
        if (!username?.trim()) return { error: 'Username is required' }
        if (!password) return { error: 'Password is required' }

        try {
            // Fetch admin profile
            const { data: profile, error: profileErr } = await supabase
                .from('admin_profile')
                .select('*')
                .eq('username', username.trim())
                .maybeSingle()

            if (profileErr) return { error: profileErr.message }
            if (!profile) return { error: 'Invalid admin credentials' }

            // Fetch password hash
            const { data: pwdData, error: pwdErr } = await supabase
                .from('admin_password')
                .select('password_hash')
                .eq('id', profile.id)
                .maybeSingle()

            if (pwdErr) return { error: pwdErr.message }
            if (!pwdData) return { error: 'Security configurations not found' }

            const passMatch = await bcrypt.compare(password, pwdData.password_hash)
            if (!passMatch) return { error: 'Invalid admin credentials' }

            const adminUser = {
                id: profile.id,
                full_name: profile.full_name,
                username: profile.username,
                phone: profile.phone,
                email: profile.email,
                profile_image_url: profile.profile_image_url,
                role: 'admin'
            }

            persistSession(adminUser, 'admin', profile)
            return { success: true }
        } catch (err) {
            return { error: 'Authentication failed. Please check your connection.' }
        }
    }, [persistSession])

    // -------------------------------
    // LOGOUT
    // -------------------------------
    const logout = useCallback(() => {
        localStorage.removeItem(SESSION_KEY)
        setUser(null)
        setRole(null)
        setMerchantProfile(null)
    }, [])

    return (
        <AuthContext.Provider value={{
            user,
            role,
            merchantProfile,
            loading,
            signupMerchant,
            loginMerchant,
            loginAdmin,
            logout,
            isAuthenticated: !!user,
            isMerchant: role === 'merchant',
            isAdmin: role === 'admin',
        }}>
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth must be used within AuthProvider')
    return ctx
}
