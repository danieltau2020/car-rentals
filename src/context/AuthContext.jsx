import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      if (!s) { setProfile(null); setLoading(false) }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadProfile = useCallback(async (uid) => {
    setLoading(true)
    for (let i = 0; i < 3; i++) {
      const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
      if (data) { setProfile(data); break }
      await new Promise((r) => setTimeout(r, 600))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (session?.user?.id) loadProfile(session.user.id)
  }, [session?.user?.id, loadProfile])

  const signUp = async ({ email, password, fullName }) => {
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    if (error) throw error
    return data
  }

  const verifyOtp = async ({ email, token, type = 'signup' }) => {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type })
    if (error) throw error
    return data
  }

  const resendCode = async (email, type = 'signup') => {
    const { error } = await supabase.auth.resend({ type, email })
    if (error) throw error
  }

  const signIn = async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    return data
  }

  const signInWithGoogle = async () => {
  let enabled = null // null = can't determine (older library)

  if (typeof supabase.auth.getAuthorities === 'function') {
    try {
      const { data, error: checkErr } = await supabase.auth.getAuthorities()
      if (!checkErr) {
        const list = Array.isArray(data) ? data : (data?.authorities ?? [])
        enabled = list.some((p) => (p.name || p.provider) === 'google' && !!p.url)
      }
    } catch {
      enabled = null
    }
  }

  // Only block when we're CERTAIN Google isn't configured
  if (enabled === false) {
    throw new Error(
      "Google sign-in isn't set up yet. Please create your account with email & password."
    )
  }

  // Otherwise, proceed with the OAuth redirect
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw new Error(error.message)
}

  const sendResetCode = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw error
  }

  const updatePassword = async (password) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
  }

  const signOut = async () => { await supabase.auth.signOut() }

  const value = {
    session, profile, loading,
    user: session?.user ?? null,
    role: profile?.role ?? null,
    isStaff: profile?.role === 'admin' || profile?.role === 'staff',
    isAdmin: profile?.role === 'admin',
    refreshProfile: () => session?.user?.id && loadProfile(session.user.id),
    signUp, verifyOtp, resendCode, signIn, signInWithGoogle, sendResetCode, updatePassword, signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}