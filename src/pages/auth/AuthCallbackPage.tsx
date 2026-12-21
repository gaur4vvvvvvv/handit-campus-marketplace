import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'

export const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    // 1. Inspect URL parameters for OAuth errors from provider
    const searchParams = new URLSearchParams(window.location.search)
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith('#') ? window.location.hash.substring(1) : window.location.hash
    )

    const errorParam = searchParams.get('error') || hashParams.get('error')
    const errorDescription =
      searchParams.get('error_description') || hashParams.get('error_description')

    if (errorParam) {
      // Safe, sanitized error message without exposing tokens or internal codes
      console.warn('[Handit Auth Callback] OAuth error returned from provider:', errorParam, errorDescription)
      if (errorDescription?.includes('access_denied') || errorParam === 'access_denied') {
        setErrorMessage('Sign-in was cancelled. Please try again when you are ready.')
      } else {
        setErrorMessage('Unable to complete Google authentication. Please try logging in again.')
      }
      return
    }

    let isMounted = true

    // 2. Check if a session is already established by automatic PKCE detection
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (!isMounted) return
      if (error) {
        console.error('[Handit Auth Callback] Error checking session:', error.message)
        setErrorMessage('Authentication session could not be established. Please try logging in again.')
        return
      }
      if (session) {
        navigate('/', { replace: true })
      }
    })

    // 3. Listen for SIGNED_IN event triggered by automatic SDK PKCE code exchange
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return
      if (session && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')) {
        navigate('/', { replace: true })
      }
    })

    // 4. Timeout fallback in case code exchange fails or URL had no valid session/code
    const timeoutTimer = setTimeout(() => {
      if (isMounted) {
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (!session && isMounted) {
            setErrorMessage(
              'Authentication timed out or could not verify credentials. Please try signing in again.'
            )
          } else if (session && isMounted) {
            navigate('/', { replace: true })
          }
        })
      }
    }, 8000)

    return () => {
      isMounted = false
      subscription.unsubscribe()
      clearTimeout(timeoutTimer)
    }
  }, [navigate])

  return (
    <div className="min-h-screen bg-brand-cream flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-brand-border shadow-card p-8 sm:p-10 text-center">
        {/* Brand Logo Header */}
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className="w-8 h-8 rounded-lg bg-brand-teal text-white flex items-center justify-center font-heading font-extrabold text-sm shadow-xs">
            H
          </div>
          <span className="font-heading font-bold text-xl tracking-tight text-brand-teal">
            Handit
          </span>
          <span className="text-brand-coral text-sm font-bold">✦</span>
        </div>

        {errorMessage ? (
          /* Error State */
          <div className="space-y-5 animate-in fade-in duration-300">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">error</span>
            </div>
            <div>
              <h2 className="font-heading font-bold text-lg text-brand-dark mb-1.5">
                Authentication Issue
              </h2>
              <p className="font-sans text-xs text-brand-muted leading-relaxed">
                {errorMessage}
              </p>
            </div>
            <div className="pt-2">
              <Link to="/login">
                <Button variant="teal" size="md" className="w-full">
                  Return to Log in
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          /* Connecting / Loading State */
          <div className="space-y-5">
            <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-3 border-brand-teal/20 animate-pulse"></div>
              <span className="material-symbols-outlined text-3xl animate-spin text-brand-teal">
                progress_activity
              </span>
            </div>
            <div>
              <h2 className="font-heading font-bold text-lg text-brand-dark mb-1">
                Completing Google Sign In
              </h2>
              <p className="font-sans text-xs text-brand-muted">
                Establishing your secure session with Handit...
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] text-brand-muted font-sans">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-teal animate-ping"></span>
              <span>Encrypted peer network</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
