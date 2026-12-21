import React, { useEffect, useState, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import type { Listing, ListingPrivateLocation, BorrowRequest, Review } from '../../types'
import { formatRupees } from '../../lib/utils'
import { formatDistance, getDistanceKm, useUserLocation } from '../../lib/geo'
import { LocationMap } from '../../components/map/LocationMap'
import { useAuth } from '../../hooks/useAuth'
import { useWishlist } from '../../hooks/useWishlist'
import { BorrowRequestModal } from '../../components/borrows/BorrowRequestModal'
import { ReviewList } from '../../components/reviews/ReviewList'
import { fetchReviewsForUser } from '../../services/reviewService'
import {
  calculateDurationDays,
  checkDateConflict,
  getApprovedBorrowForListing,
  fetchListingPrivateLocation,
} from '../../services/borrowService'
import { getOrCreateConversation } from '../../services/chatService'

export const ItemDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const userLocation = useUserLocation()
  const { user } = useAuth()
  const { isSaved, toggleSave } = useWishlist()
  const isItemSaved = id ? isSaved(id) : false

  const handleToggleWishlist = async () => {
    if (!user) {
      navigate('/login')
      return
    }
    if (!id) return
    try {
      await toggleSave(id)
    } catch (err) {
      console.warn('[ItemDetailPage] Wishlist toggle note:', err)
    }
  }

  const [listing, setListing] = useState<Listing | null>(null)
  const [privateLocation, setPrivateLocation] = useState<ListingPrivateLocation | null>(null)
  const [approvedBorrow, setApprovedBorrow] = useState<BorrowRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)
  const [ownerReviews, setOwnerReviews] = useState<Review[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)

  // Booking & Date Selection State
  const todayStr = new Date().toISOString().split('T')[0]
  const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0]

  const [startDate, setStartDate] = useState<string>(todayStr)
  const [endDate, setEndDate] = useState<string>(tomorrowStr)
  const [dateConflictError, setDateConflictError] = useState<string | null>(null)
  const [showRequestModal, setShowRequestModal] = useState(false)

  // Calculate inclusive duration and total price
  const durationDays = calculateDurationDays(startDate, endDate)
  const totalPrice = listing
    ? Math.round(listing.daily_price * durationDays * 100) / 100
    : 0

  // Check date conflict whenever dates change
  const verifyAvailability = useCallback(async (start: string, end: string, listingId: string) => {
    if (!start || !end || start > end) {
      setDateConflictError('Invalid date range.')
      return
    }
    const res = await checkDateConflict(listingId, start, end)
    if (res.hasConflict) {
      setDateConflictError('This item is already booked for the selected dates.')
    } else {
      setDateConflictError(null)
    }
  }, [])

  const handleStartDateChange = (newStart: string) => {
    setStartDate(newStart)
    if (endDate < newStart) {
      setEndDate(newStart)
      if (id) verifyAvailability(newStart, newStart, id)
    } else if (id) {
      verifyAvailability(newStart, endDate, id)
    }
  }

  const handleEndDateChange = (newEnd: string) => {
    setEndDate(newEnd)
    if (id) {
      verifyAvailability(startDate, newEnd, id)
    }
  }

  useEffect(() => {
    async function fetchItem() {
      if (!id) {
        setError('No listing ID provided.')
        setLoading(false)
        return
      }

      if (!isSupabaseConfigured) {
        setError('Database connection not configured.')
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        const { data, error: fetchErr } = await supabase
          .from('listings')
          .select(`
            id,
            title,
            description,
            category,
            condition,
            daily_price,
            replacement_value,
            security_deposit_amount,
            location_name,
            latitude,
            longitude,
            max_radius_km,
            photo_urls,
            specs,
            included_accessories,
            handoff_preference,
            status,
            is_available,
            created_at,
            updated_at,
            owner_id,
            owner:profiles (
              id,
              display_name,
              legal_name,
              avatar_url,
              student_verification_status,
              neighborhood,
              rating_average,
              rating_count,
              items_lent_count
            )
          `)
          .eq('id', id)
          .maybeSingle()

        if (fetchErr) {
          throw new Error(fetchErr.message)
        }

        if (!data) {
          setError('Listing not found. It may have been removed or borrowed.')
          setListing(null)
        } else {
          const itemData = {
            ...data,
            daily_price: Number(data.daily_price),
            replacement_value: data.replacement_value ? Number(data.replacement_value) : undefined,
            specs: (data.specs as Record<string, string>) || {},
            owner: Array.isArray(data.owner) ? data.owner[0] : data.owner,
          } as unknown as Listing

          setListing(itemData)

          // Fetch lender community reviews
          if (data.owner_id) {
            setReviewsLoading(true)
            fetchReviewsForUser(data.owner_id)
              .then((revs) => setOwnerReviews(revs))
              .catch((rErr) => console.warn('[ItemDetailPage] Reviews fetch note:', rErr))
              .finally(() => setReviewsLoading(false))
          }

          // 1. If viewer is owner, fetch exact private location info
          if (user && data.owner_id === user.id) {
            const privLoc = await fetchListingPrivateLocation(id)
            if (privLoc) {
              setPrivateLocation(privLoc)
            }
          }
          // 2. If viewer is not owner, check if they are an approved borrower
          else if (user) {
            const approved = await getApprovedBorrowForListing(id, user.id)
            if (approved) {
              setApprovedBorrow(approved)
              const privLoc = await fetchListingPrivateLocation(id)
              if (privLoc) {
                setPrivateLocation(privLoc)
              }
            }
          }
        }
      } catch (err) {
        console.error('Error fetching listing details:', err)
        setError((err as Error).message || 'Failed to load listing.')
      } finally {
        setLoading(false)
      }
    }

    fetchItem()
  }, [id, user])

  // Initial date conflict check after load
  useEffect(() => {
    if (id && startDate && endDate) {
      verifyAvailability(startDate, endDate, id)
    }
  }, [id, startDate, endDate, verifyAvailability])

  const handleRequestClick = () => {
    if (!user) {
      navigate('/login')
      return
    }
    setShowRequestModal(true)
  }

  const [chatLoading, setChatLoading] = useState(false)

  const handleMessageLender = async () => {
    if (!user) {
      navigate('/login')
      return
    }
    if (!listing) return
    setChatLoading(true)
    try {
      console.log('[ItemDetailPage] Opening conversation with lender:', {
        currentUserId: user.id,
        participantId: listing.owner_id,
        listingId: listing.id,
        borrowId: approvedBorrow?.id,
      })
      const convId = await getOrCreateConversation({
        currentUserId: user.id,
        participantId: listing.owner_id,
        listingId: listing.id,
        borrowId: approvedBorrow?.id,
      })
      console.log('[ItemDetailPage] Received conversation ID, navigating:', convId)
      navigate(`/messages/${convId}`)
    } catch (err) {
      const errMsg = (err as Error).message || 'Failed to open conversation.'
      console.error('[ItemDetailPage] Error starting conversation:', err)
      alert(`Could not start chat: ${errMsg}`)
    } finally {
      setChatLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full animate-pulse space-y-6">
        <div className="h-4 bg-neutral-200 rounded w-1/4" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="aspect-[16/9] bg-neutral-200 rounded-2xl" />
            <div className="h-8 bg-neutral-200 rounded w-1/2" />
            <div className="h-20 bg-neutral-200 rounded" />
          </div>
          <div className="lg:col-span-4 h-80 bg-neutral-200 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (error || !listing) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-brand-border p-10 shadow-card flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-brand-coral-soft text-brand-coral flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">search_off</span>
          </div>
          <h2 className="font-heading font-bold text-xl text-brand-dark">Listing Not Found</h2>
          <p className="font-sans text-xs sm:text-sm text-brand-muted max-w-sm">
            {error || "The item you're looking for doesn't exist or is currently unavailable."}
          </p>
          <Link to="/" className="mt-2">
            <Button variant="teal" size="md">
              ← Browse Available Gear
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  // Determine if exact location is unlocked for current viewer
  const isOwner = Boolean(user && user.id === listing.owner_id)
  const isApprovedBorrower = Boolean(approvedBorrow && (approvedBorrow.status === 'approved' || approvedBorrow.status === 'active'))
  const isExactLocationUnlocked = (isOwner || isApprovedBorrower) && Boolean(privateLocation)

  // Map coordinates: use exact if unlocked, otherwise approximate
  const mapCoords = isExactLocationUnlocked && privateLocation
    ? { latitude: privateLocation.exact_latitude, longitude: privateLocation.exact_longitude }
    : {
        latitude: listing.approximate_latitude ?? listing.latitude ?? 28.5355,
        longitude: listing.approximate_longitude ?? listing.longitude ?? 77.2588,
      }

  // Distance calculation from user's current location to item
  let distanceKm: number | null = null
  if (
    userLocation &&
    mapCoords.latitude != null &&
    mapCoords.longitude != null &&
    !isNaN(mapCoords.latitude) &&
    !isNaN(mapCoords.longitude)
  ) {
    distanceKm = getDistanceKm(
      userLocation.latitude,
      userLocation.longitude,
      mapCoords.latitude,
      mapCoords.longitude
    )
  }

  const distanceFormatted =
    distanceKm != null ? formatDistance(distanceKm, listing.location_name) : listing.location_name

  const photos =
    listing.photo_urls && listing.photo_urls.length > 0
      ? listing.photo_urls
      : ['https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=800&q=80']

  const ownerName =
    listing.owner?.display_name ||
    listing.owner?.legal_name ||
    'Student Peer'

  const isOwnerVerified = listing.owner?.student_verification_status === 'verified'

  const handoffLabels: Record<string, string> = {
    door_lobby: 'Building Lobby / Residence Gate',
    public_meetup: 'Campus Library / Student Hub',
    hostel_gate: 'Hostel Gate / Building Lobby',
    custom_agreed: 'Agreed Public Meetup Point',
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <nav className="flex items-center gap-2 text-xs font-sans text-brand-muted">
          <Link to="/" className="hover:text-brand-dark transition-colors">
            Explore
          </Link>
          <span>/</span>
          <span className="text-brand-muted">{listing.category}</span>
          <span>/</span>
          <span className="text-brand-dark font-heading font-semibold truncate max-w-xs sm:max-w-md">
            {listing.title}
          </span>
        </nav>

        {/* Save to Wishlist Button */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={isItemSaved ? 'Remove from wishlist' : 'Save to wishlist'}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-heading font-semibold transition-all shadow-xs ${
            isItemSaved
              ? 'bg-brand-coral-soft text-brand-coral border-brand-coral/30'
              : 'bg-white hover:bg-neutral-50 text-brand-dark border-brand-border'
          }`}
        >
          <span className={`material-symbols-outlined text-[16px] ${isItemSaved ? 'font-fill text-brand-coral' : 'text-brand-muted'}`}>
            favorite
          </span>
          <span>{isItemSaved ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {/* Main Grid: Left Column Details & Media (8 cols), Right Column Sidebar (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Media Showcase & Description */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Main Photo Viewer */}
          <div className="bg-white rounded-3xl p-3 sm:p-4 border border-brand-border shadow-subtle overflow-hidden">
            <div className="relative aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden bg-neutral-100">
              <img
                src={photos[activePhotoIdx] || photos[0]}
                alt={listing.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 left-3">
                <span className="px-3 py-1 rounded-full backdrop-blur-md bg-white/95 font-heading text-xs font-bold shadow-xs flex items-center gap-1.5 text-brand-dark">
                  <span className="material-symbols-outlined text-xs text-brand-coral">location_on</span>
                  <span>{distanceFormatted}</span>
                </span>
              </div>
              <div className="absolute bottom-3 left-3">
                <Badge variant="neutral" className="bg-black/75 text-white font-heading text-xs shadow-xs">
                  {listing.condition}
                </Badge>
              </div>
            </div>

            {/* Thumbnail Strip (if multiple photos) */}
            {photos.length > 1 && (
              <div className="flex items-center gap-2.5 mt-3 px-1 overflow-x-auto pb-1">
                {photos.map((photoUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      activePhotoIdx === idx
                        ? 'border-brand-teal shadow-xs scale-102'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Item Header & Narrative */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-brand-border shadow-subtle space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge variant="teal">{listing.category}</Badge>
                <Badge variant="neutral">{listing.condition}</Badge>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-brand-muted font-sans">
                <span className="material-symbols-outlined text-sm text-brand-teal">schedule</span>
                <span>Active on Campus</span>
              </div>
            </div>

            <div>
              <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-brand-dark tracking-tight">
                {listing.title}
              </h1>
              <p className="font-sans text-xs text-brand-muted mt-1 flex items-center gap-1">
                <span className="material-symbols-outlined text-sm text-brand-teal">near_me</span>
                <span>{listing.location_name}</span>
                <span className="mx-1">&bull;</span>
                <span>Within {listing.max_radius_km} km lending radius</span>
              </p>
            </div>

            <div className="pt-4 border-t border-brand-border">
              <h3 className="font-heading text-xs uppercase tracking-wider text-brand-muted font-bold mb-2">
                About this Item
              </h3>
              <p className="font-sans text-sm text-brand-dark leading-relaxed whitespace-pre-line">
                {listing.description}
              </p>
            </div>

            {/* Included Accessories */}
            {listing.included_accessories && listing.included_accessories.length > 0 && (
              <div className="pt-4 border-t border-brand-border">
                <h3 className="font-heading text-xs uppercase tracking-wider text-brand-muted font-bold mb-2.5">
                  Included Accessories
                </h3>
                <div className="flex flex-wrap gap-2">
                  {listing.included_accessories.map((acc) => (
                    <span
                      key={acc}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-cream border border-brand-border text-xs font-sans text-brand-dark"
                    >
                      <span className="material-symbols-outlined text-xs text-brand-teal">check</span>
                      <span>{acc}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Equipment Specifications (if available) */}
            {listing.specs && Object.keys(listing.specs).length > 0 && (
              <div className="pt-4 border-t border-brand-border">
                <h3 className="font-heading text-xs uppercase tracking-wider text-brand-muted font-bold mb-3">
                  Equipment Specifications
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {Object.entries(listing.specs).map(([specKey, specVal]) => (
                    <div
                      key={specKey}
                      className="p-3 rounded-xl bg-[#FAF8F5] border border-brand-border text-center space-y-1"
                    >
                      <p className="font-heading text-[10.5px] uppercase tracking-wider text-brand-muted font-semibold">
                        {specKey}
                      </p>
                      <p className="font-heading text-xs font-bold text-brand-dark truncate">
                        {specVal}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Location & Handover with Safe-Radius / Unlocked Exact Map */}
            <div className="pt-6 border-t border-brand-border space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg font-bold text-brand-dark">
                  Location &amp; Handover
                </h3>
                <span className="px-2.5 py-1 rounded-full bg-brand-teal-soft text-brand-teal font-heading text-xs font-semibold flex items-center gap-1 border border-teal-200">
                  <span className="material-symbols-outlined text-sm">near_me</span>
                  <span>{distanceFormatted}</span>
                </span>
              </div>

              {/* Owner Privacy Assurance Card */}
              {isOwner && privateLocation?.exact_address && (
                <div className="p-3.5 bg-brand-teal-soft/60 rounded-xl border border-teal-200 text-xs text-brand-dark flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-base text-brand-teal shrink-0 mt-0.5">lock</span>
                  <div className="space-y-0.5">
                    <p className="font-heading font-bold text-brand-dark">
                      Owner View: Private Address Protected
                    </p>
                    <p className="font-sans text-brand-muted text-[11.5px]">
                      Your private address (<em>{privateLocation.exact_address}</em>) is securely hidden. Prospective borrowers only see the ~350m neighborhood zone below until you approve their request.
                    </p>
                  </div>
                </div>
              )}

              {/* Approved Borrower Unlocked Location Card */}
              {isApprovedBorrower && privateLocation?.exact_address && (
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-brand-dark space-y-2 shadow-xs">
                  <div className="flex items-center gap-2 text-emerald-800 font-heading font-bold text-sm">
                    <span className="material-symbols-outlined text-base">lock_open</span>
                    <span>Pickup Location Unlocked (Borrow Approved)</span>
                  </div>
                  <p className="font-sans text-brand-dark">
                    Exact Address: <strong className="text-black font-heading font-bold">{privateLocation.exact_address}</strong>
                  </p>
                  {privateLocation.pickup_notes && (
                    <p className="font-sans text-brand-muted text-[11.5px]">
                      Lender Instructions: {privateLocation.pickup_notes}
                    </p>
                  )}
                  {approvedBorrow?.handoff_location_notes && (
                    <p className="font-sans text-brand-muted text-[11.5px]">
                      Handoff Specifics: {approvedBorrow.handoff_location_notes}
                    </p>
                  )}
                </div>
              )}

              {/* Interactive Location Map */}
              <div className="relative rounded-2xl overflow-hidden border border-brand-border shadow-subtle">
                <LocationMap
                  latitude={mapCoords.latitude}
                  longitude={mapCoords.longitude}
                  radiusMeters={isExactLocationUnlocked ? undefined : 350}
                  locationName={isExactLocationUnlocked && privateLocation?.exact_address ? privateLocation.exact_address : listing.location_name}
                  height="260px"
                  interactive={true}
                  showRadiusOverlay={!isExactLocationUnlocked}
                  showControls={true}
                  showPublicSimulatorBadge={false}
                  markerIcon={isExactLocationUnlocked ? 'pin_drop' : 'photo_camera'}
                  markerLabel={isExactLocationUnlocked ? 'Exact Pickup Point' : 'Approx. Zone'}
                />

                <div className="bg-white/95 backdrop-blur-md px-4 py-2.5 border-t border-brand-border flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-base text-brand-teal">
                      {isExactLocationUnlocked ? 'verified_user' : 'lock'}
                    </span>
                    <span className="font-heading font-semibold text-brand-dark">
                      {isExactLocationUnlocked
                        ? 'Exact pickup location verified and unlocked for your loan'
                        : 'Exact pickup location shared after owner approval'}
                    </span>
                  </div>
                  <span className="font-sans text-[11.5px] text-brand-muted">
                    Recommended: {(listing.handoff_preference && handoffLabels[listing.handoff_preference]) || 'Safe daylight spot'} • {listing.location_name.split(',')[0]}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Verified Host Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-brand-border shadow-subtle flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {listing.owner?.avatar_url ? (
                <img
                  src={listing.owner.avatar_url}
                  alt={ownerName}
                  className="w-14 h-14 rounded-full object-cover ring-2 ring-brand-teal-soft"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-brand-teal text-white font-heading font-extrabold text-xl flex items-center justify-center">
                  {ownerName.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <Link to={`/users/${listing.owner_id}`} className="hover:text-brand-teal transition-colors">
                    <h3 className="font-heading text-base font-bold text-brand-dark hover:underline">{ownerName}</h3>
                  </Link>
                  {isOwnerVerified && (
                    <Badge variant="teal" size="sm" className="font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">verified</span>
                      Verified Student
                    </Badge>
                  )}
                </div>
                <p className="font-sans text-xs text-brand-muted mt-0.5">
                  Lender on Handit &bull; {listing.owner?.neighborhood || 'Campus Hub'}
                </p>
                <div className="flex items-center gap-3 text-[11px] font-sans text-brand-muted mt-2">
                  {listing.owner?.rating_count && listing.owner.rating_count > 0 ? (
                    <span className="flex items-center gap-1 font-semibold text-brand-dark">
                      <span className="material-symbols-outlined text-amber-500 text-xs">star</span>
                      <span>{(listing.owner.rating_average ?? 0).toFixed(1)}</span>
                      <span className="text-brand-muted font-normal">({listing.owner.rating_count} {listing.owner.rating_count === 1 ? 'review' : 'reviews'})</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-brand-muted font-medium">
                      <span className="material-symbols-outlined text-xs text-brand-muted">rate_review</span>
                      <span>No reviews yet</span>
                    </span>
                  )}
                  <span>&bull;</span>
                  <span>{listing.owner?.items_lent_count || 0} items lent</span>
                </div>
              </div>
            </div>

            <div className="shrink-0 w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {!isOwner && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={chatLoading}
                  onClick={handleMessageLender}
                  className="font-bold flex items-center justify-center gap-1.5 text-xs text-brand-teal border-brand-teal/40 hover:bg-brand-teal-soft"
                >
                  <span className="material-symbols-outlined text-base">chat</span>
                  <span>{chatLoading ? 'Connecting...' : 'Message Lender'}</span>
                </Button>
              )}
              <span className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-teal-soft text-brand-teal text-xs font-heading font-semibold">
                <span className="material-symbols-outlined text-sm">lock</span>
                Student Trust Shield
              </span>
            </div>
          </div>

          {/* Verified Community Feedback */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-brand-border shadow-subtle space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading text-lg font-bold text-brand-dark">
                  Verified Reviews &amp; Ratings
                </h3>
                <p className="font-sans text-xs text-brand-muted mt-0.5">
                  Peer feedback from completed college gear loans.
                </p>
              </div>
              {listing.owner?.rating_count && listing.owner.rating_count > 0 ? (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-heading font-bold text-amber-800">
                  <span className="material-symbols-outlined text-sm text-amber-500">star</span>
                  <span>{(listing.owner.rating_average ?? 0).toFixed(1)} / 5.0</span>
                </div>
              ) : null}
            </div>

            <ReviewList
              reviews={ownerReviews}
              loading={reviewsLoading}
              emptyMessage={`${ownerName} has no reviews yet. Be the first verified student to complete a borrow!`}
            />
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Booking & Pricing Sidebar (4 cols) */}
        <div className="lg:col-span-4 sticky top-24 w-full">
          <div className="bg-white rounded-3xl p-6 border border-brand-border shadow-card flex flex-col gap-5">
            {/* Daily Price Header */}
            <div className="flex items-baseline justify-between pb-4 border-b border-brand-border">
              <div>
                <span className="font-heading text-3xl font-extrabold text-brand-dark">
                  {formatRupees(listing.daily_price)}
                </span>
                <span className="font-sans text-xs text-brand-muted font-normal"> / day</span>
              </div>
              <Badge variant={listing.is_available ? 'teal' : 'neutral'} size="sm" className="font-semibold">
                {listing.is_available ? 'Available' : 'Unavailable'}
              </Badge>
            </div>

            {/* If Current User is Owner */}
            {isOwner ? (
              <div className="space-y-4">
                <div className="p-4 bg-brand-cream/80 rounded-2xl border border-brand-border text-xs text-brand-dark space-y-1.5">
                  <div className="flex items-center gap-1.5 font-heading font-bold text-brand-teal">
                    <span className="material-symbols-outlined text-base">storefront</span>
                    <span>Your Listing</span>
                  </div>
                  <p className="text-[11.5px] text-brand-muted leading-relaxed">
                    You listed this gear for your campus community. Incoming borrow requests and borrower messages appear in your Activity Hub.
                  </p>
                </div>
                <Link to="/activity" className="block">
                  <Button variant="teal" size="md" className="w-full font-bold">
                    View Incoming Requests in Activity →
                  </Button>
                </Link>
              </div>
            ) : isApprovedBorrower ? (
              /* Approved Borrower State */
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-900 space-y-2">
                  <div className="flex items-center gap-1.5 font-heading font-bold">
                    <span className="material-symbols-outlined text-base text-emerald-600">check_circle</span>
                    <span>Borrow Approved!</span>
                  </div>
                  <p className="text-[11.5px] text-emerald-800 leading-relaxed">
                    {ownerName} has approved your loan request for {approvedBorrow?.start_date} to {approvedBorrow?.end_date}.
                  </p>
                </div>
                <div className="space-y-2">
                  <Button
                    variant="teal"
                    size="md"
                    disabled={chatLoading}
                    className="w-full font-bold flex items-center justify-center gap-1.5 text-xs"
                    onClick={handleMessageLender}
                  >
                    <span className="material-symbols-outlined text-base">chat</span>
                    <span>{chatLoading ? 'Connecting...' : 'Chat with Lender'}</span>
                  </Button>
                  <Link to="/activity" className="block">
                    <Button variant="outline" size="md" className="w-full font-bold text-xs">
                      View Loan in Activity Hub →
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              /* Borrower Booking Form Controls */
              <div className="space-y-4">
                {/* Date Selection */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-xs font-bold text-brand-dark">Select Rental Dates</span>
                    <span className="text-[11px] font-sans text-brand-teal font-semibold">
                      {durationDays} {durationDays === 1 ? 'day' : 'days'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label htmlFor="start-date" className="block text-[10.5px] font-heading font-semibold text-brand-muted uppercase tracking-wider">
                        Start Date
                      </label>
                      <input
                        id="start-date"
                        type="date"
                        min={todayStr}
                        value={startDate}
                        onChange={(e) => handleStartDateChange(e.target.value)}
                        className="w-full text-xs font-sans p-2.5 rounded-xl border border-brand-border bg-[#FCFBF9] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-teal/40"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="end-date" className="block text-[10.5px] font-heading font-semibold text-brand-muted uppercase tracking-wider">
                        End Date
                      </label>
                      <input
                        id="end-date"
                        type="date"
                        min={startDate || todayStr}
                        value={endDate}
                        onChange={(e) => handleEndDateChange(e.target.value)}
                        className="w-full text-xs font-sans p-2.5 rounded-xl border border-brand-border bg-[#FCFBF9] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-teal/40"
                      />
                    </div>
                  </div>

                  {dateConflictError && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px] flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm shrink-0">event_busy</span>
                      <span>{dateConflictError}</span>
                    </div>
                  )}
                </div>

                {/* Trust Waiver Callout */}
                <div className="p-3 bg-brand-teal-soft rounded-2xl border border-brand-teal/20 text-xs text-brand-teal space-y-1">
                  <p className="font-heading font-bold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm">shield</span>
                    ₹0 Security Deposit Required
                  </p>
                  <p className="text-[11.5px] text-brand-muted leading-relaxed">
                    Campus-verified students borrow without upfront security deposits.
                  </p>
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2 text-xs font-sans text-brand-muted pt-1 border-t border-brand-border">
                  <div className="flex items-center justify-between">
                    <span>{formatRupees(listing.daily_price)} × {durationDays} {durationDays === 1 ? 'day' : 'days'}:</span>
                    <span className="font-heading font-semibold text-brand-dark">{formatRupees(totalPrice)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Campus Community Fee:</span>
                    <span className="font-medium text-emerald-600">₹0 (Free)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Refundable Deposit:</span>
                    <span className="font-medium text-emerald-600">₹0</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-neutral-100 font-heading font-bold text-sm text-brand-dark">
                    <span>Total Amount:</span>
                    <span className="text-brand-teal text-base">{formatRupees(totalPrice)}</span>
                  </div>
                </div>

                {/* Request to Borrow Button */}
                <div className="pt-2">
                  <Button
                    variant="coral"
                    size="lg"
                    className="w-full font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
                    disabled={Boolean(dateConflictError) || durationDays < 1 || !listing.is_available}
                    onClick={handleRequestClick}
                  >
                    <span className="material-symbols-outlined text-lg">outgoing_mail</span>
                    <span>Request to Borrow</span>
                  </Button>
                  <p className="text-[11px] text-center text-brand-muted mt-2">
                    Lender approval required. Exact pickup unlocked upon approval.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showRequestModal && (
        <BorrowRequestModal
          isOpen={showRequestModal}
          onClose={() => setShowRequestModal(false)}
          listing={listing}
          startDate={startDate}
          endDate={endDate}
          durationDays={durationDays}
          totalPrice={totalPrice}
          onSuccess={() => {
            // Re-check availability
            verifyAvailability(startDate, endDate, listing.id)
          }}
        />
      )}
    </div>
  )
}
