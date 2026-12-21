import React from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'

export const RegisterPage: React.FC = () => {
  return (
    <div className="w-full max-w-5xl bg-white border border-brand-border rounded-3xl shadow-card overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
        {/* Left Column: Brand & Trust */}
        <div className="lg:col-span-5 bg-gradient-to-b from-[#FFF9F6] to-[#FFF4EE] p-8 lg:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-brand-border">
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-brand-teal text-white flex items-center justify-center font-heading font-extrabold text-sm">
                H
              </div>
              <span className="font-heading font-bold text-2xl tracking-tight text-brand-dark">handit</span>
              <span className="text-brand-coral text-base font-bold">✦</span>
            </Link>

            <Badge variant="teal" size="sm">
              ✦ Campus &amp; Neighborhood Trust ✦
            </Badge>

            <h1 className="font-heading text-2xl lg:text-3xl font-bold text-brand-dark leading-tight">
              Borrow what you need. <br />Lend what you cherish.
            </h1>

            <p className="font-sans text-xs sm:text-sm text-brand-muted leading-relaxed">
              Handit connects students and neighbors within trusted campus networks to share camera gear, audio tech, study materials, and tools safely.
            </p>
          </div>

          <div className="pt-6 border-t border-brand-border/60 text-xs text-brand-muted font-sans flex items-center justify-between">
            <span>Built for student communities</span>
            <span className="text-brand-coral font-semibold">✦ Delhi NCR</span>
          </div>
        </div>

        {/* Right Column: Setup Form */}
        <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between bg-white">
          <div>
            <Badge variant="teal" size="sm" className="mb-3">
              <span className="material-symbols-outlined text-[13px] font-bold">shield</span>
              <span>Identity Security</span>
            </Badge>

            <h2 className="font-heading text-2xl font-bold text-brand-dark tracking-tight mb-1">
              Let's get you set up
            </h2>
            <p className="font-sans text-xs text-brand-muted mb-6">
              Step 1 of 2 · Basic profile details (Legal name, DOB, university email).
            </p>

            <div className="space-y-4">
              <div className="p-4 bg-brand-teal-soft/60 border border-brand-teal/20 rounded-xl text-xs text-brand-teal leading-relaxed">
                <p className="font-heading font-bold mb-0.5">🔒 Safe &amp; Encrypted Student Vault</p>
                <p className="text-brand-muted text-[11px]">
                  Government IDs are never collected. During onboarding, only your student ID photo is uploaded and kept private.
                </p>
              </div>

              <div className="pt-4 flex flex-col gap-3">
                <Link to="/verify">
                  <Button variant="teal" size="lg" className="w-full text-sm">
                    Continue to Student Verification (Step 2) →
                  </Button>
                </Link>
                <p className="text-center text-xs text-brand-muted font-sans">
                  Already have an account?{' '}
                  <Link to="/login" className="text-brand-teal font-heading font-bold hover:underline">
                    Log In
                  </Link>
                </p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-brand-border text-center text-xs text-brand-muted">
            <span className="text-brand-teal font-bold">✦</span> Built for trusted communities.
          </div>
        </div>
      </div>
    </div>
  )
}
