import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import type { UserProfile, Listing, Review } from '../../types'
import { formatRupees } from '../../lib/utils'
import { ReviewList } from '../../components/reviews/ReviewList'
import { fetchReviewsForUser } from '../../services/reviewService'

export const UserProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [listings, setListings] = useState<Listing[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadUserProfile() {
      if (!id || !isSupabaseConfigured) {
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        // 1. Fetch user profile
        const { data: profData, error: profError } = await supabase
          .from('profiles')
          .select(`
            id,
            display_name,
            legal_name,
            avatar_url,
            student_verification_status,
            neighborhood,
            bio,
            rating_average,
            rating_count,
            items_lent_count,
            items_borrowed_count,
            created_at
          `)
          .eq('id', id)
          .maybeSingle()

        if (profError) throw profError
        if (!profData) {
          setError('User profile not found.')
          setLoading(false)
          return
        }

        setProfile(profData as unknown as UserProfile)

        // 2. Fetch active listings & reviews in parallel
        const [listingsRes, userReviews] = await Promise.all([
          supabase
            .from('listings')
            .select('id, title, category, condition, daily_price, photo_urls, location_name, is_available')
            .eq('owner_id', id)
            .order('created_at', { ascending: false }),
          fetchReviewsForUser(id),
        ])

        if (listingsRes.data) {
          setListings(listingsRes.data as unknown as Listing[])
        }
        setReviews(userReviews)
      } catch (err) {
        console.error('[UserProfilePage] Error loading profile:', err)
        setError((err as Error).message || 'Failed to load user profile.')
      } finally {
        setLoading(false)
      }
    }

    loadUserProfile()
  }, [id])

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-3xl animate-spin text-brand-teal">
            progress_activity
          </span>
          <p className="font-heading text-sm text-brand-muted">Loading student profile...</p>
        </div>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-brand-border p-10 shadow-card flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-brand-coral-soft text-brand-coral flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">person_off</span>
          </div>
          <h2 className="font-heading font-bold text-xl text-brand-dark">Profile Not Found</h2>
          <p className="font-sans text-xs sm:text-sm text-brand-muted max-w-sm">
            {error || 'This user profile could not be found or has not been activated yet.'}
          </p>
          <Link to="/" className="mt-2">
            <Button variant="teal" size="md">
              ← Back to Explore
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  const displayName = profile.display_name || profile.legal_name || 'Student Peer'
  const isVerified = profile.student_verification_status === 'verified'
  const hasReviews = Boolean(profile.rating_count && profile.rating_count > 0)

  const memberSince = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : '2026'

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Left Column: Trust Identity Card */}
        <aside className="w-full lg:w-80 bg-white rounded-3xl border border-brand-border p-6 sm:p-7 shadow-subtle flex flex-col gap-5 shrink-0">
          <div className="text-center">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                className="w-24 h-24 rounded-full object-cover mx-auto mb-3 ring-4 ring-brand-teal-soft"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-brand-teal text-white font-heading font-extrabold text-3xl flex items-center justify-center mx-auto mb-3 ring-4 ring-brand-teal-soft">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <h1 className="font-heading font-extrabold text-xl text-brand-dark tracking-tight">
              {displayName}
            </h1>

            {profile.neighborhood && (
              <p className="font-sans text-xs text-brand-muted mt-1 flex items-center justify-center gap-1">
                <span className="material-symbols-outlined text-xs text-brand-coral">location_on</span>
                <span>{profile.neighborhood}</span>
              </p>
            )}

            <p className="font-sans text-[11px] text-brand-muted mt-0.5">
              Member since {memberSince}
            </p>

            <div className="mt-3 inline-block">
              {isVerified ? (
                <Badge variant="teal" size="sm" className="font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">verified</span>
                  ✦ Verified Student
                </Badge>
              ) : (
                <Badge variant="neutral" size="sm" className="font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">shield</span>
                  Campus Community Peer
                </Badge>
              )}
            </div>
          </div>

          {profile.bio && (
            <p className="font-sans text-xs text-brand-dark bg-[#FAF8F5] p-3 rounded-xl border border-brand-border italic leading-relaxed">
              "{profile.bio}"
            </p>
          )}

          {/* Core Trust Statistics */}
          <div className="grid grid-cols-3 gap-2 pt-4 border-t border-brand-border text-center">
            <div className="p-2.5 bg-[#FAF8F5] rounded-xl border border-brand-border/60">
              <span className="font-heading font-bold text-base text-brand-dark block">
                {profile.items_lent_count ?? 0}
              </span>
              <span className="text-[10px] font-sans text-brand-muted">Lent</span>
            </div>

            <div className="p-2.5 bg-[#FAF8F5] rounded-xl border border-brand-border/60">
              <span className="font-heading font-bold text-base text-brand-dark block">
                {profile.items_borrowed_count ?? 0}
              </span>
              <span className="text-[10px] font-sans text-brand-muted">Borrowed</span>
            </div>

            <div className="p-2.5 bg-[#FAF8F5] rounded-xl border border-brand-border/60">
              <div className="flex items-center justify-center gap-0.5 text-brand-dark font-heading font-bold text-base">
                <span className="material-symbols-outlined text-amber-500 text-xs">star</span>
                <span>{hasReviews ? (profile.rating_average ?? 0).toFixed(1) : '—'}</span>
              </div>
              <span className="text-[10px] font-sans text-brand-muted">
                {hasReviews ? `${profile.rating_count} rev.` : '0 rev.'}
              </span>
            </div>
          </div>

          {/* Student Trust Shield Pill */}
          <div className="p-3.5 bg-brand-teal-soft/60 rounded-2xl border border-teal-200/60 text-xs text-brand-dark space-y-1">
            <div className="flex items-center gap-1.5 font-heading font-bold text-brand-teal">
              <span className="material-symbols-outlined text-sm">shield</span>
              <span>Student Trust Shield</span>
            </div>
            <p className="font-sans text-[11px] text-brand-muted leading-relaxed">
              Verified students exchange gear securely with peer accountability and permanent transaction records.
            </p>
          </div>
        </aside>

        {/* Right Column: Listings and Reviews */}
        <div className="flex-1 space-y-6 w-full">
          {/* Active Listings by User */}
          <div className="bg-white rounded-3xl border border-brand-border p-6 sm:p-8 shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <div>
                <h2 className="font-heading font-extrabold text-xl text-brand-dark">
                  Gear by {displayName}
                </h2>
                <p className="font-sans text-xs text-brand-muted mt-0.5">
                  Available equipment listed on campus.
                </p>
              </div>
              <Badge variant="teal" size="sm">
                {listings.length} {listings.length === 1 ? 'Item' : 'Items'}
              </Badge>
            </div>

            {listings.length === 0 ? (
              <div className="p-6 bg-[#FAF8F5] rounded-2xl border border-brand-border text-center space-y-1">
                <p className="font-heading font-semibold text-xs text-brand-dark">No Active Listings</p>
                <p className="font-sans text-[11.5px] text-brand-muted">
                  {displayName} does not currently have any active gear published.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                {listings.map((item) => (
                  <Link
                    key={item.id}
                    to={`/items/${item.id}`}
                    className="group bg-white rounded-2xl border border-brand-border hover:border-brand-teal/40 overflow-hidden shadow-subtle hover:shadow-card transition-all flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-neutral-100 overflow-hidden relative">
                      <img
                        src={item.photo_urls?.[0] || 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=400&q=80'}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                      />
                      <div className="absolute top-2 left-2">
                        <Badge variant="neutral" size="sm" className="bg-white/95 text-brand-dark font-bold text-[10px]">
                          {item.condition}
                        </Badge>
                      </div>
                    </div>
                    <div className="p-3.5 flex flex-col justify-between flex-1 space-y-2">
                      <div>
                        <span className="text-[10px] font-heading font-semibold text-brand-teal uppercase tracking-wider block">
                          {item.category}
                        </span>
                        <h3 className="font-heading font-bold text-xs text-brand-dark group-hover:text-brand-teal transition-colors truncate">
                          {item.title}
                        </h3>
                      </div>
                      <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                        <span className="font-heading font-bold text-xs text-brand-dark">
                          {formatRupees(item.daily_price)} <span className="text-[10px] font-normal text-brand-muted">/ day</span>
                        </span>
                        <span className="text-[10px] font-sans text-brand-teal font-semibold group-hover:translate-x-0.5 transition-transform">
                          View →
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Verified Reviews Section */}
          <div className="bg-white rounded-3xl border border-brand-border p-6 sm:p-8 shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <div>
                <h2 className="font-heading font-extrabold text-xl text-brand-dark">
                  Verified Reviews &amp; Ratings
                </h2>
                <p className="font-sans text-xs text-brand-muted mt-0.5">
                  Honest feedback from completed loans with {displayName}.
                </p>
              </div>
              {hasReviews ? (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-heading font-bold text-amber-800">
                  <span className="material-symbols-outlined text-sm text-amber-500">star</span>
                  <span>{(profile.rating_average ?? 0).toFixed(1)} / 5.0 ({profile.rating_count ?? 0})</span>
                </div>
              ) : null}
            </div>

            <ReviewList
              reviews={reviews}
              emptyMessage={`${displayName} does not have any reviews yet. Complete a loan with this student to leave the first review!`}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
