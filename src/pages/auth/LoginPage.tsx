import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../hooks/useAuth'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { signInWithGoogle, signInWithPassword, isConfigured } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!isConfigured) {
      setErrorMessage(
        'Supabase backend is not configured yet. Please configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
      )
      return
    }

    setIsSubmitting(true)
    const { error } = await signInWithPassword(email, password)
    setIsSubmitting(false)

    if (error) {
      setErrorMessage(error.message)
    } else {
      navigate('/')
    }
  }

  const handleGoogleLogin = async () => {
    setErrorMessage(null)

    if (!isConfigured) {
      setErrorMessage(
        'Supabase Google OAuth is not configured yet. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
      )
      return
    }

    setIsGoogleLoading(true)
    const { error } = await signInWithGoogle()
    if (error) {
      setIsGoogleLoading(false)
      setErrorMessage(error.message)
    }
  }

  return (
    <div className="w-full flex items-center justify-center p-2 sm:p-4">
      <div className="max-w-4xl w-full bg-white rounded-3xl border border-brand-border shadow-card overflow-hidden flex flex-col md:flex-row">
        
        {/* LEFT COLUMN: Editorial Lifestyle Visual with Tagline */}
        <div className="relative w-full md:w-1/2 min-h-[380px] md:min-h-[620px] bg-[#FAF6F3] p-6 md:p-8 flex flex-col justify-between overflow-hidden border-b md:border-b-0 md:border-r border-[#EFE9E5]">
          
          {/* Top Brand Bar */}
          <div className="flex items-center justify-between z-10">
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-white/90 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-brand-border shadow-xs hover:bg-white transition-colors"
            >
              <div className="w-5 h-5 rounded-md bg-brand-teal text-white flex items-center justify-center font-heading font-extrabold text-xs">
                H
              </div>
              <span className="font-heading font-bold text-sm tracking-tight text-brand-teal">
                Handit
              </span>
            </Link>
          </div>

          {/* Centerpiece Editorial Visual */}
          <div className="my-auto py-5 relative flex items-center justify-center">
            <div className="relative w-full max-w-[300px] aspect-square rounded-2xl overflow-hidden shadow-subtle border border-[#EAE3DE] bg-[#FFF7F2]">
              <img
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuB8nFvpRrisPEMlMErMQXVqhkGXNz7TEEwd9iqmDC7L3xOl_5jHnv9Ug4Uts1w6V6H_U1cBhkxAOL_ym8e-tHde5f1El43ZgPfwnWq5rOtIGMSVC6IxApfu0zFBL5Wrz1OcS-h7pfkcvEgTC9r5Ph6lpLJVueitbNnLE9wAV23z0bKHZEExiFRY5fJUSvYCUgQocTW_Kb6BVYP7My-LPaTbBLi3Mxw1Gki98Gz1gw3NvxK89cT1nte9"
                alt="Curated student items flatlay"
                className="w-full h-full object-cover object-center"
              />
              {/* Corner badge */}
              <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-heading font-semibold bg-white/95 backdrop-blur-sm text-brand-dark shadow-xs border border-brand-border">
                <span className="text-brand-teal">✦</span> 100% Peer Verified
              </div>
            </div>
          </div>

          {/* Bottom Headline & Tagline */}
          <div className="z-10 mt-auto pt-2">
            <h2 className="text-2xl sm:text-3xl font-heading font-bold text-brand-dark tracking-tight leading-tight">
              Borrow, don't buy.
            </h2>
            <p className="text-brand-muted text-xs sm:text-sm mt-1.5 leading-relaxed font-sans">
              Access cameras, tech, books, and gear from verified students and neighbors in your campus community.
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: Sign In Form & Real Google OAuth */}
        <div className="w-full md:w-1/2 p-6 sm:p-8 md:p-10 flex flex-col justify-center bg-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-brand-teal"></span>
              <span className="text-xs font-heading font-semibold uppercase tracking-wider text-brand-muted">
                Member Portal
              </span>
            </div>
            <span className="text-brand-coral text-sm font-bold">✦</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-brand-dark tracking-tight mt-1">
            Welcome back
          </h1>
          <p className="text-brand-muted text-sm mt-1 mb-6 font-sans">
            Continue your borrowing journey.
          </p>

          {/* Error Message Alert */}
          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-sans leading-relaxed flex items-start gap-2">
              <span className="material-symbols-outlined text-base shrink-0 mt-0.5 text-red-600">error</span>
              <p className="flex-1">{errorMessage}</p>
            </div>
          )}

          {/* Continue with Google Button */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isGoogleLoading}
            className="w-full bg-white hover:bg-[#FAF7F5] border border-brand-border-dark text-brand-dark font-heading font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-3 transition-colors text-sm shadow-xs active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
          >
            {isGoogleLoading ? (
              <span className="material-symbols-outlined text-lg animate-spin text-brand-teal">progress_activity</span>
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.04h3.88c2.27-2.09 3.66-5.17 3.66-9.14z"
                  fill="#4285F4"
                />
                <path
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.04c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.13C3.27 21.37 7.34 24 12 24z"
                  fill="#34A853"
                />
                <path
                  d="M5.28 14.28c-.25-.72-.38-1.49-.38-2.28s.13-1.56.38-2.28V6.59H1.26C.46 8.19 0 9.99 0 12s.46 3.81 1.26 5.41l4.02-3.13z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.27 2.63 1.26 6.59l4.02 3.13c.95-2.83 3.6-4.97 6.72-4.97z"
                  fill="#EA4335"
                />
              </svg>
            )}
            <span className="font-sans font-medium text-sm text-brand-dark">
              {isGoogleLoading ? 'Connecting to Google...' : 'Continue with Google'}
            </span>
          </button>

          {/* Divider */}
          <div className="relative w-full my-5 flex items-center justify-center">
            <div className="w-full border-t border-[#EAE5E2]"></div>
            <span className="absolute bg-white px-3 text-[11px] text-[#8C827A] uppercase tracking-wider font-heading font-semibold">
              OR
            </span>
          </div>

          {/* Email / Password Form */}
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <div>
              <Input
                label="Email address"
                type="email"
                required
                placeholder="you@university.edu or email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-heading font-semibold text-brand-dark">Password</label>
                <Link to="#forgot" className="text-xs text-brand-teal hover:underline font-heading font-semibold">
                  Forgot password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-brand-border-dark focus:border-brand-teal focus:ring-1 focus:ring-brand-teal outline-none rounded-xl px-4 py-3 pr-10 text-sm text-brand-dark bg-[#FAF7F5] transition-all font-sans placeholder:text-[#9E9791]"
                />
                <button
                  type="button"
                  aria-label="Toggle password visibility"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 text-[#8C827A] hover:text-brand-dark transition-colors p-1"
                >
                  <span className="material-symbols-outlined text-lg leading-none">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="teal"
              size="lg"
              className="w-full mt-2"
              isLoading={isSubmitting}
            >
              Log in
            </Button>
          </form>

          {/* Sign up prompt */}
          <p className="text-center text-xs text-brand-muted mt-5 font-sans">
            Don't have an account?{' '}
            <Link to="/register" className="text-brand-teal font-heading font-bold hover:underline ml-0.5">
              Create one
            </Link>
          </p>

          {/* Verified Community Note */}
          <div className="flex items-center justify-center gap-1.5 mt-7 pt-4 border-t border-[#F2ECE8] text-xs text-brand-muted font-sans">
            <span className="text-brand-teal font-semibold">✦</span> Built for trusted communities.
          </div>
        </div>

      </div>
    </div>
  )
}
