import React, { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../hooks/useAuth'
import type { Review, Listing } from '../../types'
import { ReviewList } from '../../components/reviews/ReviewList'
import { fetchReviewsForUser } from '../../services/reviewService'
import { supabase } from '../../lib/supabase'
import { formatRupees } from '../../lib/utils'

export const ProfilePage: React.FC = () => {
  const { user, profile, loading, signOut, isConfigured } = useAuth()
  const [myReviews, setMyReviews] = useState<Review[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [myListings, setMyListings] = useState<Listing[]>([])
  const [listingsLoading, setListingsLoading] = useState(false)
  const [listingActionId, setListingActionId] = useState<string | null>(null)
  const [listingActionError, setListingActionError] = useState<string | null>(null)

  const loadMyListings = useCallback(async () => {
    if (!user?.id) return
    setListingsLoading(true)
    try {
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('owner_id', user.id)
        .neq('status', 'archived')
        .order('created_at', { ascending: false })
      if (!error && data) {
        setMyListings(data as unknown as Listing[])
      }
    } catch (err) {
      console.warn('[ProfilePage] Load my listings note:', err)
    } finally {
      setListingsLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    if (user?.id) {
      setReviewsLoading(true)
      fetchReviewsForUser(user.id)
        .then((revs) => setMyReviews(revs))
        .catch((err) => console.warn('[ProfilePage] Reviews fetch note:', err))
        .finally(() => setReviewsLoading(false))

      loadMyListings()
    }
  }, [user?.id, loadMyListings])

  const handleToggleAvailability = async (listing: Listing) => {
    if (!user) return
    setListingActionId(listing.id)
    setListingActionError(null)
    try {
      const newAvail = !listing.is_available
      const { error } = await supabase
        .from('listings')
        .update({ is_available: newAvail, updated_at: new Date().toISOString() })
        .eq('id', listing.id)
        .eq('owner_id', user.id)

      if (error) throw error
      setMyListings((prev) =>
        prev.map((item) => (item.id === listing.id ? { ...item, is_available: newAvail } : item))
      )
    } catch (err) {
      setListingActionError((err as Error).message || 'Failed to update availability.')
    } finally {
      setListingActionId(null)
    }
  }

  const handleTogglePause = async (listing: Listing) => {
    if (!user) return
    setListingActionId(listing.id)
    setListingActionError(null)
    try {
      const newStatus = listing.status === 'paused' ? 'active' : 'paused'
      const { error } = await supabase
        .from('listings')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', listing.id)
        .eq('owner_id', user.id)

      if (error) throw error
      setMyListings((prev) =>
        prev.map((item) => (item.id === listing.id ? { ...item, status: newStatus } : item))
      )
    } catch (err) {
      setListingActionError((err as Error).message || 'Failed to update listing status.')
    } finally {
      setListingActionId(null)
    }
  }

  const handleArchiveListing = async (listing: Listing) => {
    if (!user) return
    if (!window.confirm(`Are you sure you want to archive "${listing.title}"? It will no longer appear in the marketplace.`)) return

    setListingActionId(listing.id)
    setListingActionError(null)
    try {
      // 1. Verify no ongoing or pending borrows exist
      const { data: activeBorrows, error: borrowErr } = await supabase
        .from('borrows')
        .select('id, status')
        .eq('listing_id', listing.id)
        .in('status', ['requested', 'approved', 'active'])

      if (borrowErr) throw borrowErr
      if (activeBorrows && activeBorrows.length > 0) {
        throw new Error('Cannot archive listing while it has active or pending borrow requests. Complete or resolve ongoing loans first.')
      }

      // 2. Safe archiving to preserve transaction history
      const { error } = await supabase
        .from('listings')
        .update({ status: 'archived', is_available: false, updated_at: new Date().toISOString() })
        .eq('id', listing.id)
        .eq('owner_id', user.id)

      if (error) throw error
      setMyListings((prev) => prev.filter((item) => item.id !== listing.id))
    } catch (err) {
      setListingActionError((err as Error).message || 'Failed to archive listing.')
    } finally {
      setListingActionId(null)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 w-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-3xl animate-spin text-brand-teal">
            progress_activity
          </span>
          <p className="font-heading text-sm text-brand-muted">Loading student account...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-brand-border p-8 shadow-card flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-brand-teal-soft text-brand-teal flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">account_circle</span>
          </div>
          <h1 className="font-heading text-2xl font-bold text-brand-dark">Sign in to your account</h1>
          <p className="font-sans text-sm text-brand-muted max-w-md">
            Sign in with your Google university account to view your lending activity, manage your student ID verification, and borrow items.
          </p>
          <Link to="/login" className="mt-2">
            <Button variant="teal" size="md">
              Go to Sign In
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  const verificationStatus = profile?.student_verification_status || 'pending'
  const displayName = profile?.display_name || user.email?.split('@')[0] || 'Student Peer'

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Profile Sidebar */}
        <aside className="w-full lg:w-80 bg-white rounded-2xl border border-brand-border p-6 shadow-subtle flex flex-col gap-4">
          <div className="text-center">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                className="w-20 h-20 rounded-full object-cover mx-auto mb-3 ring-4 ring-brand-teal-soft"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-brand-teal text-white font-heading font-extrabold text-2xl flex items-center justify-center mx-auto mb-3 ring-4 ring-brand-teal-soft">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <h2 className="font-heading font-bold text-lg text-brand-dark">{displayName}</h2>
            <p className="font-sans text-xs text-brand-muted">{user.email}</p>
            {profile?.neighborhood && (
              <p className="font-sans text-[11px] text-brand-muted mt-0.5">{profile.neighborhood}</p>
            )}

            <div className="mt-3 inline-block">
              {verificationStatus === 'verified' ? (
                <Badge variant="teal" size="sm" className="font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">verified</span>
                  ✦ Verified Student
                </Badge>
              ) : verificationStatus === 'pending' ? (
                <Badge variant="warning" size="sm" className="font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">hourglass_empty</span>
                  Student ID Pending
                </Badge>
              ) : (
                <Badge variant="coral" size="sm" className="font-bold flex items-center gap-1">
                  <span className="material-symbols-outlined text-xs">cancel</span>
                  Verification Rejected
                </Badge>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-4 border-t border-brand-border text-center">
            <div className="p-2 bg-[#FAF8F5] rounded-xl">
              <span className="font-heading font-bold text-base text-brand-dark">
                {profile?.items_lent_count ?? 0}
              </span>
              <p className="text-[10px] font-sans text-brand-muted">Lent</p>
            </div>
            <div className="p-2 bg-[#FAF8F5] rounded-xl">
              <span className="font-heading font-bold text-base text-brand-dark">
                {profile?.items_borrowed_count ?? 0}
              </span>
              <p className="text-[10px] font-sans text-brand-muted">Borrowed</p>
            </div>
            <div className="p-2 bg-[#FAF8F5] rounded-xl">
              <div className="flex items-center justify-center gap-0.5 text-brand-dark font-heading font-bold text-base">
                <span className="material-symbols-outlined text-amber-500 text-xs">star</span>
                <span>{profile?.rating_count && profile.rating_count > 0 ? (profile.rating_average ?? 0).toFixed(1) : '—'}</span>
              </div>
              <p className="text-[10px] font-sans text-brand-muted">
                {profile?.rating_count ? `${profile.rating_count} rev.` : '0 rev.'}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <Button
              variant="outline"
              size="sm"
              className="w-full text-xs text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
              onClick={() => signOut()}
            >
              Sign Out
            </Button>
          </div>
        </aside>

        {/* Profile Content */}
        <div className="flex-1 space-y-6 w-full">
          {/* Verification Banner if pending */}
          {verificationStatus === 'pending' && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-amber-600 text-2xl mt-0.5">shield</span>
                <div>
                  <h4 className="font-heading font-bold text-sm text-brand-dark">
                    Complete Student Verification
                  </h4>
                  <p className="font-sans text-xs text-brand-muted mt-0.5 max-w-xl">
                    Upload your college ID photo to get verified. Verified students can borrow high-value items with zero deposit.
                  </p>
                </div>
              </div>
              <Link to="/verify" className="shrink-0">
                <Button variant="teal" size="sm" className="font-semibold text-xs whitespace-nowrap">
                  Upload Student ID →
                </Button>
              </Link>
            </div>
          )}

          {/* Account Details Card */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 shadow-subtle space-y-6">
            <div>
              <h3 className="font-heading font-bold text-xl text-brand-dark">Account Settings &amp; Trust</h3>
              <p className="font-sans text-xs text-brand-muted mt-1 leading-relaxed">
                Your Handit profile connects to verified student communities. Government IDs are never collected.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 bg-brand-cream rounded-xl border border-brand-border/60">
                <span className="font-sans text-[11px] text-brand-muted uppercase tracking-wider block font-semibold">
                  Google Identity
                </span>
                <span className="font-heading text-sm font-bold text-brand-dark mt-1 block">
                  {user.email}
                </span>
                <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
                  <span className="material-symbols-outlined text-xs">check_circle</span>
                  Authenticated via Google OAuth
                </span>
              </div>

              <div className="p-4 bg-brand-cream rounded-xl border border-brand-border/60">
                <span className="font-sans text-[11px] text-brand-muted uppercase tracking-wider block font-semibold">
                  Student Trust Level
                </span>
                <span className="font-heading text-sm font-bold text-brand-dark mt-1 block capitalize">
                  {verificationStatus}
                </span>
                <span className="text-[11px] text-brand-muted mt-1 block">
                  {profile?.student_id_storage_path ? 'Encrypted ID file on record' : 'No student ID uploaded yet'}
                </span>
              </div>
            </div>

            <div className="p-4 bg-[#FAF8F5] rounded-xl border border-brand-border/60 text-xs text-brand-muted space-y-1">
              <p className="font-heading font-bold text-brand-dark flex items-center gap-1.5">
                <span className="material-symbols-outlined text-sm text-brand-teal">lock</span>
                Private Encrypted Vault
              </p>
              <p className="text-[11.5px] leading-relaxed">
                Student ID images are stored in a private Supabase Storage bucket (`student-ids`) and protected by Row Level Security. Only you and authorized verifiers can access your file.
              </p>
            </div>

            {!isConfigured && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 space-y-1">
                <p className="font-heading font-bold">Connecting to Supabase</p>
                <p className="text-[11px]">
                  Provide your Supabase URL and anon key in <code>.env</code> to activate live database sync.
                </p>
              </div>
            )}
          </div>

          {/* Owner Listing Management Section */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <div>
                <h3 className="font-heading font-bold text-xl text-brand-dark">
                  My Listed Equipment
                </h3>
                <p className="font-sans text-xs text-brand-muted mt-0.5">
                  Manage your campus gear, toggle availability, and monitor rental statuses.
                </p>
              </div>
              <Link to="/listings/new/step-1">
                <Button variant="coral" size="sm" pill className="text-xs font-bold">
                  + Add Gear
                </Button>
              </Link>
            </div>

            {listingActionError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">error</span>
                <span>{listingActionError}</span>
              </div>
            )}

            {listingsLoading ? (
              <div className="py-6 text-center text-xs text-brand-muted animate-pulse">
                Loading your listed items...
              </div>
            ) : myListings.length === 0 ? (
              <div className="p-8 bg-[#FAF8F5] rounded-2xl border border-brand-border text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto mb-1">
                  <span className="material-symbols-outlined text-2xl">inventory_2</span>
                </div>
                <h4 className="font-heading font-bold text-sm text-brand-dark">No equipment listed yet</h4>
                <p className="font-sans text-xs text-brand-muted max-w-sm mx-auto">
                  Earn money and help campus peers by listing your camera gear, textbooks, lab equipment, or calculators.
                </p>
                <div className="pt-2">
                  <Link to="/listings/new/step-1">
                    <Button variant="teal" size="sm" className="text-xs font-bold">
                      + Create First Listing
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-brand-border/60">
                {myListings.map((item) => {
                  const isProcessing = listingActionId === item.id
                  return (
                    <div
                      key={item.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.photo_urls?.[0] || 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=400&q=80'}
                          alt={item.title}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 border border-brand-border"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-heading font-bold uppercase tracking-wider text-brand-teal">
                              {item.category}
                            </span>
                            <span className="text-[10px] font-heading font-semibold text-brand-muted">
                              &bull; {item.condition}
                            </span>
                          </div>
                          <h4 className="font-heading font-bold text-sm text-brand-dark truncate max-w-xs sm:max-w-md">
                            {item.title}
                          </h4>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="font-heading font-extrabold text-brand-dark">
                              {formatRupees(item.daily_price)} <span className="font-normal text-brand-muted text-[11px]">/ day</span>
                            </span>
                            <span className="text-brand-border">&bull;</span>
                            {item.status === 'paused' ? (
                              <Badge variant="neutral" size="sm" className="bg-neutral-100 text-neutral-600">
                                Paused
                              </Badge>
                            ) : item.is_available ? (
                              <Badge variant="teal" size="sm" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                                Available
                              </Badge>
                            ) : (
                              <Badge variant="warning" size="sm" className="bg-amber-50 text-amber-800 border-amber-200">
                                On Loan / Reserved
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Management Controls */}
                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                        <Link to={`/items/${item.id}`}>
                          <Button variant="outline" size="sm" className="text-xs px-2.5 py-1.5">
                            View
                          </Button>
                        </Link>

                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isProcessing}
                          onClick={() => handleTogglePause(item)}
                          className="text-xs px-2.5 py-1.5"
                        >
                          {item.status === 'paused' ? 'Resume' : 'Pause'}
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isProcessing}
                          onClick={() => handleToggleAvailability(item)}
                          className="text-xs px-2.5 py-1.5"
                        >
                          {item.is_available ? 'Set Busy' : 'Set Free'}
                        </Button>

                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleArchiveListing(item)}
                          aria-label="Archive listing"
                          title="Archive listing"
                          className="p-1.5 rounded-lg text-brand-muted hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">archive</span>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Reviews Received Section */}
          <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-brand-border">
              <div>
                <h3 className="font-heading font-bold text-xl text-brand-dark">
                  Reviews You've Received
                </h3>
                <p className="font-sans text-xs text-brand-muted mt-0.5">
                  Verified peer ratings from completed borrow and lend transactions.
                </p>
              </div>
              {profile?.rating_count && profile.rating_count > 0 ? (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-heading font-bold text-amber-800">
                  <span className="material-symbols-outlined text-sm text-amber-500">star</span>
                  <span>{(profile.rating_average ?? 0).toFixed(1)} / 5.0 ({profile.rating_count})</span>
                </div>
              ) : null}
            </div>

            <ReviewList
              reviews={myReviews}
              loading={reviewsLoading}
              emptyMessage="You have not received any reviews yet. Complete loans on campus to build your student trust rating!"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
