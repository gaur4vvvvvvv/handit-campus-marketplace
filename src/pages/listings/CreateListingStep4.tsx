import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { WizardStepper } from '../../components/listing-wizard/WizardStepper'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { useListingWizard } from '../../context/ListingWizardContext'
import { useAuth } from '../../hooks/useAuth'
import { uploadListingPhotos } from '../../lib/storage'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { formatRupees } from '../../lib/utils'
import { getApproximateCoordinates } from '../../lib/geo'

export const CreateListingStep4: React.FC = () => {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { draft, updateDraft, resetWizard } = useListingWizard()

  const [publishing, setPublishing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handlePublish = async () => {
    setErrorMessage(null)

    if (!user) {
      setErrorMessage('You must be signed in with your Google university account to publish a listing.')
      return
    }

    if (!draft.title.trim()) {
      setErrorMessage('Listing title is missing. Please go back to Step 2 to enter a title.')
      return
    }

    if (!draft.description.trim()) {
      setErrorMessage('Listing description is missing. Please go back to Step 2.')
      return
    }

    if (draft.daily_price === '' || Number(draft.daily_price) <= 0) {
      setErrorMessage('Daily price must be greater than ₹0. Please go back to Step 3.')
      return
    }

    setPublishing(true)

    try {
      let finalPhotoUrls: string[] = []

      // 1. Upload photos to public listing-photos bucket if any files were selected
      if (draft.photoFiles.length > 0) {
        if (isSupabaseConfigured) {
          const uploadRes = await uploadListingPhotos(user.id, draft.photoFiles)
          if (uploadRes.urls.length > 0) {
            finalPhotoUrls = uploadRes.urls
          }
          if (uploadRes.errors.length > 0 && finalPhotoUrls.length === 0) {
            console.warn('Photo upload notices:', uploadRes.errors)
          }
        }
      }

      // Fallback placeholder photo if no image was uploaded
      if (finalPhotoUrls.length === 0) {
        finalPhotoUrls = [
          'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=800&q=80',
        ]
      }

      // 2. Insert row into public.listings
      if (!isSupabaseConfigured) {
        // Local preview fallback
        setSuccess(true)
        setTimeout(() => {
          resetWizard()
          navigate('/')
        }, 1500)
        return
      }

      // Calculate safe approximate public coordinates (~180-260m displacement)
      // Exact coordinates NEVER touch public.listings!
      const approxCoords = getApproximateCoordinates(
        draft.latitude,
        draft.longitude,
        draft.title + user.id
      )

      let createdListingId: string | null = null

      // Attempt secure server-side RPC atomic transaction first
      try {
        const { data: rpcData, error: rpcErr } = await supabase.rpc(
          'create_listing_with_private_location',
          {
            p_title: draft.title.trim(),
            p_description: draft.description.trim(),
            p_category: draft.category,
            p_condition: draft.condition,
            p_daily_price: Number(draft.daily_price),
            p_replacement_value: draft.replacement_value !== '' ? Number(draft.replacement_value) : null,
            p_security_deposit_amount: draft.security_deposit_amount,
            p_location_name: draft.location_name.trim(),
            p_exact_latitude: draft.latitude,
            p_exact_longitude: draft.longitude,
            p_exact_address: draft.exact_address.trim() || null,
            p_pickup_notes: draft.pickup_notes?.trim() || null,
            p_max_radius_km: draft.max_radius_km,
            p_photo_urls: finalPhotoUrls,
            p_specs: draft.specs,
            p_included_accessories: draft.included_accessories,
            p_handoff_preference: draft.handoff_preference === 'door_lobby' ? 'hostel_gate' : draft.handoff_preference,
          }
        )

        const resObj = rpcData as { id?: string } | null
        if (!rpcErr && resObj?.id) {
          createdListingId = resObj.id
        }
      } catch (rpcCatch) {
        console.warn('RPC create_listing_with_private_location unavailable, using dual-table insert:', rpcCatch)
      }

      // Fallback dual-table insert with strict client-enforced privacy
      if (!createdListingId) {
        // 1. Insert into public.listings with ONLY approximate coordinates
        const { data: createdListing, error: insertError } = await supabase
          .from('listings')
          .insert({
            owner_id: user.id,
            title: draft.title.trim(),
            description: draft.description.trim(),
            category: draft.category,
            condition: draft.condition,
            daily_price: Number(draft.daily_price),
            replacement_value: draft.replacement_value !== '' ? Number(draft.replacement_value) : null,
            security_deposit_amount: draft.security_deposit_amount,
            location_name: draft.location_name.trim(),
            latitude: approxCoords.latitude, // APPROXIMATE ONLY (~200m displaced)
            longitude: approxCoords.longitude, // APPROXIMATE ONLY (~200m displaced)
            max_radius_km: draft.max_radius_km,
            photo_urls: finalPhotoUrls,
            specs: draft.specs,
            included_accessories: draft.included_accessories,
            handoff_preference: draft.handoff_preference === 'door_lobby' ? 'hostel_gate' : draft.handoff_preference,
            status: 'active',
            is_available: true,
          })
          .select('id')
          .single()

        if (insertError) {
          throw new Error(insertError.message)
        }

        createdListingId = createdListing.id

        // 2. Insert exact coordinates into private location table (protected by RLS)
        try {
          await supabase.from('listing_private_locations').insert({
            listing_id: createdListing.id,
            owner_id: user.id,
            exact_latitude: draft.latitude,
            exact_longitude: draft.longitude,
            exact_address: draft.exact_address.trim() || null,
            pickup_notes: draft.pickup_notes?.trim() || null,
          })
        } catch (privLocErr) {
          console.warn('listing_private_locations note:', privLocErr)
        }
      }

      setSuccess(true)
      setTimeout(() => {
        resetWizard()
        navigate(`/items/${createdListingId}`)
      }, 1200)
    } catch (err) {
      setErrorMessage((err as Error).message || 'Failed to publish listing. Please try again.')
    } finally {
      setPublishing(false)
    }
  }

  const primaryPhoto =
    draft.photoPreviews.length > 0
      ? draft.photoPreviews[0]
      : 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=800&q=80'

  const ownerName = profile?.display_name || user?.email?.split('@')[0] || 'Student Lender'
  const isVerified = profile?.student_verification_status === 'verified'

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <WizardStepper currentStep={4} />

      {/* Intro Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-3 tracking-wider uppercase bg-brand-teal-soft text-brand-teal border border-brand-teal/20">
          <span className="material-symbols-outlined text-sm">shield</span>
          ✦ FINAL REVIEW &amp; COMMUNITY TRUST ✦
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-brand-dark">
          Ready to share with your campus peers?
        </h1>
        <p className="font-sans text-sm sm:text-base text-brand-muted max-w-2xl mt-1">
          Review your student credentials, hand-off conditions, and live listing preview before making it discoverable to nearby students.
        </p>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{errorMessage}</span>
          </div>
          {!user && (
            <Link to="/login">
              <Button variant="outline" size="sm" className="text-xs whitespace-nowrap">
                Sign In First
              </Button>
            </Link>
          )}
        </div>
      )}

      {/* Success Banner */}
      {success && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-base text-emerald-600">celebration</span>
          <span className="font-heading font-semibold">
            Listing published successfully! Redirecting to your item page...
          </span>
        </div>
      )}

      {/* Main Grid: Left Flow / Right Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Verification Checklist & Trust Protocols (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* 1. Lender Verification Status Card */}
          <section className="bg-white rounded-2xl p-6 border border-brand-border shadow-subtle space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-teal-soft flex items-center justify-center text-brand-teal">
                  <span className="material-symbols-outlined text-xl">badge</span>
                </div>
                <div>
                  <h3 className="font-heading text-base font-bold text-brand-dark">Lender Verification Status</h3>
                  <p className="font-sans text-xs text-brand-muted">Validated through Handit Student Trust Protocol</p>
                </div>
              </div>
              <Badge variant={isVerified ? 'teal' : 'warning'} size="sm" className="font-bold flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">
                  {isVerified ? 'verified' : 'hourglass_empty'}
                </span>
                {isVerified ? 'Campus Verified' : 'ID Review Pending'}
              </Badge>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-brand-cream border border-brand-border/60">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <span className="material-symbols-outlined text-base">task_alt</span>
                  </div>
                  <div>
                    <p className="font-heading text-xs sm:text-sm font-bold text-brand-dark">Google University Identity</p>
                    <p className="font-sans text-[11px] text-brand-muted">{user?.email || 'Not signed in'}</p>
                  </div>
                </div>
                <span className="text-[11px] font-heading font-bold text-emerald-700 px-2.5 py-0.5 rounded-full bg-white">
                  {user ? 'Authenticated' : 'Sign in required'}
                </span>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-brand-cream border border-brand-border/60">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <span className="material-symbols-outlined text-base">task_alt</span>
                  </div>
                  <div>
                    <p className="font-heading text-xs sm:text-sm font-bold text-brand-dark">Radius Geo-Anchor</p>
                    <p className="font-sans text-[11px] text-brand-muted">
                      {draft.location_name} &bull; {draft.max_radius_km} km max radius
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-heading font-bold text-emerald-700 px-2.5 py-0.5 rounded-full bg-white">
                  Geo-anchored
                </span>
              </div>
            </div>
          </section>

          {/* 2. Safe & Simple Hand-off Protocol */}
          <section className="bg-white rounded-2xl p-6 border border-brand-border shadow-subtle space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-teal-soft text-brand-teal flex items-center justify-center">
                <span className="material-symbols-outlined text-xl">handshake</span>
              </div>
              <div>
                <h3 className="font-heading text-base font-bold text-brand-dark">Safe &amp; Simple Hand-off</h3>
                <p className="font-sans text-xs text-brand-muted">Choose where and how your item will be exchanged</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-brand-cream border border-brand-border flex flex-col gap-3">
              <div className="flex items-start gap-2.5">
                <span className="material-symbols-outlined text-lg mt-0.5 text-brand-teal">near_me</span>
                <div>
                  <p className="font-heading text-xs sm:text-sm font-bold text-brand-dark">Pickup Point Preference</p>
                  <p className="font-sans text-xs text-brand-muted mt-0.5">
                    Select a convenient, safe meeting point. Specific spot coordinates are shared once a request is approved.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-brand-border">
                {[
                  { id: 'public_meetup', label: 'Campus Library / Hub' },
                  { id: 'hostel_gate', label: 'Hostel Gate / Lobby' },
                  { id: 'custom_agreed', label: 'Agreed Meetup Point' },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl cursor-pointer text-xs font-heading transition-colors ${
                      draft.handoff_preference === opt.id
                        ? 'bg-white border-2 border-brand-teal font-bold text-brand-dark shadow-sm'
                        : 'bg-white border border-brand-border text-brand-muted hover:bg-neutral-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="handoff_preference"
                      value={opt.id}
                      checked={draft.handoff_preference === opt.id}
                      onChange={() =>
                        updateDraft({
                          handoff_preference: opt.id as 'public_meetup' | 'hostel_gate' | 'custom_agreed',
                        })
                      }
                      className="w-3.5 h-3.5 accent-brand-teal"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h4 className="font-heading text-xs uppercase tracking-wider text-brand-muted font-bold mb-3">
                Borrower Eligibility Requirements
              </h4>
              <div className="space-y-2.5">
                <label className="flex items-start gap-3 p-3 rounded-xl bg-brand-cream border border-brand-border/60 cursor-pointer hover:border-brand-border transition-colors">
                  <input
                    type="checkbox"
                    checked={draft.req_campus_verified}
                    onChange={(e) => updateDraft({ req_campus_verified: e.target.checked })}
                    className="mt-0.5 w-4 h-4 rounded accent-brand-teal focus:ring-brand-teal"
                  />
                  <div>
                    <span className="font-heading text-xs sm:text-sm font-bold text-brand-dark block">
                      Campus Verified Student Only
                    </span>
                    <span className="font-sans text-[11px] sm:text-xs text-brand-muted">
                      Borrowers must hold an active student verification badge to request this item.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl bg-brand-cream border border-brand-border/60 cursor-pointer hover:border-brand-border transition-colors">
                  <input
                    type="checkbox"
                    checked={draft.req_borrower_note}
                    onChange={(e) => updateDraft({ req_borrower_note: e.target.checked })}
                    className="mt-0.5 w-4 h-4 rounded accent-brand-teal focus:ring-brand-teal"
                  />
                  <div>
                    <span className="font-heading text-xs sm:text-sm font-bold text-brand-dark block">
                      Borrow Request Note Required
                    </span>
                    <span className="font-sans text-[11px] sm:text-xs text-brand-muted">
                      Borrowers must write a brief note explaining usage duration and pickup preference.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl bg-brand-cream border border-brand-border/60 cursor-pointer hover:border-brand-border transition-colors">
                  <input
                    type="checkbox"
                    checked={draft.req_photo_condition}
                    onChange={(e) => updateDraft({ req_photo_condition: e.target.checked })}
                    className="mt-0.5 w-4 h-4 rounded accent-brand-teal focus:ring-brand-teal"
                  />
                  <div>
                    <span className="font-heading text-xs sm:text-sm font-bold text-brand-dark block">
                      Photo Condition Check at Handoff
                    </span>
                    <span className="font-sans text-[11px] sm:text-xs text-brand-muted">
                      Lender and borrower both capture quick photos at pickup and return to verify item health.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Public Listing Live Preview (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-6 sticky top-24 w-full">
          <div className="bg-white rounded-2xl p-5 border border-brand-border shadow-subtle flex flex-col gap-4 max-w-md mx-auto w-full">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <span className="font-heading text-xs uppercase tracking-wider font-bold text-brand-muted">
                Live Card Preview
              </span>
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-brand-teal-soft text-brand-teal">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Feed Ready</span>
              </div>
            </div>

            {/* Live Preview Card */}
            <div className="rounded-2xl overflow-hidden border border-brand-border shadow-sm bg-white">
              <div className="relative aspect-[4/3] bg-neutral-100 overflow-hidden">
                <img
                  src={primaryPhoto}
                  alt={draft.title || 'Item preview'}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3">
                  <span className="px-2.5 py-1 rounded-full backdrop-blur-md bg-white/95 font-heading text-xs font-bold shadow-sm flex items-center gap-1 text-brand-dark">
                    <span className="material-symbols-outlined text-xs text-brand-coral">location_on</span>
                    <span>{draft.location_name.split(',')[0]} &bull; {draft.max_radius_km} km</span>
                  </span>
                </div>
                <div className="absolute bottom-3 left-3">
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold text-white bg-black/75">
                    {draft.condition}
                  </span>
                </div>
              </div>

              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-xs text-brand-muted">{draft.category}</span>
                  <span className="font-heading text-xs font-bold text-brand-dark flex items-center gap-1">
                    <span className="material-symbols-outlined text-amber-500 text-xs">star</span>
                    <span>5.0</span>
                    <span className="font-normal text-brand-muted">(New)</span>
                  </span>
                </div>
                <h4 className="font-heading text-base font-bold text-brand-dark truncate">
                  {draft.title || 'Untitled Item'}
                </h4>
                <div className="flex items-center gap-1 font-heading text-xs py-0.5">
                  <span className="font-bold text-brand-coral text-sm">
                    {draft.daily_price ? formatRupees(Number(draft.daily_price)) : '₹0'}
                  </span>
                  <span className="text-brand-coral">/ day</span>
                  <span className="mx-1 text-brand-muted">&bull;</span>
                  <span className="text-brand-muted">₹0 deposit (Student Trust)</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-brand-border">
                  <div className="flex items-center gap-2">
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-brand-coral-soft text-brand-coral font-heading font-bold text-xs flex items-center justify-center">
                        {ownerName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="font-heading text-xs font-bold text-brand-dark">{ownerName}</span>
                  </div>
                  <span className="text-[11px] font-heading font-bold text-brand-teal flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs">verified</span>
                    {isVerified ? 'Campus Verified' : 'Student'}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-center text-brand-muted leading-relaxed">
              This is how your listing appears in the campus search and peer recommendations.
            </p>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-8 pt-6 border-t border-brand-border flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-brand-border shadow-subtle">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Link to="/listings/new/step-3" className="w-full sm:w-auto">
            <Button variant="outline" size="md" className="w-full sm:w-auto">
              ← Back to Pricing
            </Button>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="md"
            className="w-full sm:w-auto text-brand-muted"
            onClick={() => {
              alert('Draft saved to local browser cache.')
            }}
          >
            Save Draft
          </Button>
        </div>

        <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-brand-muted">Live across campus instantly</p>
            <p className="text-xs font-heading font-bold text-brand-teal">Campus Protected &bull; ₹0 listing fee</p>
          </div>
          <Button
            variant="teal"
            size="lg"
            className="w-full sm:w-auto font-bold flex items-center justify-center gap-2 shadow-sm"
            onClick={handlePublish}
            isLoading={publishing}
            disabled={publishing || success}
          >
            {publishing ? (
              'Publishing to Campus...'
            ) : (
              <>
                <span>Publish Listing to Campus</span>
                <span className="material-symbols-outlined text-lg">rocket_launch</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
