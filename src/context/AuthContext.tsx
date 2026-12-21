import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { User, Session, AuthError } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { UserProfile } from '../types'

interface AuthContextType {
  user: User | null
  profile: UserProfile | null
  session: Session | null
  loading: boolean
  isConfigured: boolean
  signInWithGoogle: () => Promise<{ error: AuthError | Error | null }>
  signInWithPassword: (email: string, password: string) => Promise<{ error: AuthError | Error | null }>
  signUpWithPassword: (email: string, password: string, fullName?: string) => Promise<{ error: AuthError | Error | null }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<UserProfile | null>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  // Fetch or safely bootstrap profile for current user
  const fetchProfile = useCallback(async (currentUser: User): Promise<UserProfile | null> => {
    if (!isSupabaseConfigured) {
      return null
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUser.id)
        .maybeSingle()

      if (error && error.code !== 'PGRST116') {
        console.error('[Handit Auth] Error fetching profile:', error.message)
      }

      if (data) {
        setProfile(data as unknown as UserProfile)
        return data as unknown as UserProfile
      }

      // If user signed in via OAuth and trigger hasn't fired or profile missing, safe fallback upsert
      const initialDisplayName =
        currentUser.user_metadata?.full_name ||
        currentUser.user_metadata?.name ||
        currentUser.email?.split('@')[0] ||
        'Student Peer'

      const { data: createdProfile, error: insertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: currentUser.id,
            email: currentUser.email || '',
            display_name: initialDisplayName,
            legal_name: initialDisplayName,
            avatar_url: currentUser.user_metadata?.avatar_url || null,
            student_verification_status: 'pending' as const,
          },
          { onConflict: 'id' }
        )
        .select()
        .single()

      if (insertError) {
        console.warn('[Handit Auth] Safe profile bootstrap failed (trigger may handle it):', insertError.message)
        return null
      }

      setProfile(createdProfile as unknown as UserProfile)
      return createdProfile as unknown as UserProfile
    } catch (err) {
      console.error('[Handit Auth] Unexpected error in fetchProfile:', err)
      return null
    }
  }, [])

  // Manual refresh profile trigger
  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!user) {
      setProfile(null)
      return null
    }
    return fetchProfile(user)
  }, [user, fetchProfile])

  // Setup Supabase auth listener
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    // Check initial active session
    supabase.auth.getSession().then(({ data: { session: initialSession }, error }) => {
      if (error) {
        console.error('[Handit Auth] Error getting initial session:', error.message)
      }
      setSession(initialSession)
      setUser(initialSession?.user ?? null)
      if (initialSession?.user) {
        fetchProfile(initialSession.user).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })

    // Listen for auth state changes (OAuth redirects, token refresh, sign out)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      setSession(newSession)
      setUser(newSession?.user ?? null)

      if (event === 'SIGNED_IN' && newSession?.user) {
        await fetchProfile(newSession.user)
      } else if (event === 'SIGNED_OUT') {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [fetchProfile])

  // Sign in with Google OAuth
  const signInWithGoogle = async (): Promise<{ error: AuthError | Error | null }> => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          'Supabase is not configured yet. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
        ),
      }
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      })
      return { error }
    } catch (err) {
      return { error: err as Error }
    }
  }

  // Sign in with email and password
  const signInWithPassword = async (email: string, password: string): Promise<{ error: AuthError | Error | null }> => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          'Supabase is not configured yet. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
        ),
      }
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return { error }
    } catch (err) {
      return { error: err as Error }
    }
  }

  // Sign up with email and password
  const signUpWithPassword = async (
    email: string,
    password: string,
    fullName?: string
  ): Promise<{ error: AuthError | Error | null }> => {
    if (!isSupabaseConfigured) {
      return {
        error: new Error(
          'Supabase is not configured yet. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
        ),
      }
    }

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      })
      return { error }
    } catch (err) {
      return { error: err as Error }
    }
  }

  // Sign out
  const signOut = async (): Promise<void> => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut()
    }
    setUser(null)
    setSession(null)
    setProfile(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        session,
        loading,
        isConfigured: isSupabaseConfigured,
        signInWithGoogle,
        signInWithPassword,
        signUpWithPassword,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
