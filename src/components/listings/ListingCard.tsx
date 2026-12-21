import React from 'react'
import { Link } from 'react-router-dom'
import type { Listing } from '../../types'
import { formatRupees } from '../../lib/utils'
import { formatDistance, getDistanceKm, type UserLocation } from '../../lib/geo'

interface ListingCardProps {
  listing: Listing
  userLocation?: UserLocation
  onFavoriteToggle?: (listingId: string) => void
  isFavorited?: boolean
}

export const ListingCard: React.FC<ListingCardProps> = ({
  listing,
  userLocation,
  onFavoriteToggle,
  isFavorited = false,
}) => {
  const photo =
    listing.photo_urls && listing.photo_urls.length > 0
      ? listing.photo_urls[0]
      : 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=800&q=80'

  // Calculate distance if both points are available using public approximate coordinates
  let distanceKm: number | null = null
  const cardLat = listing.approximate_latitude ?? listing.latitude
  const cardLng = listing.approximate_longitude ?? listing.longitude
  if (
    userLocation &&
    cardLat != null &&
    cardLng != null &&
    !isNaN(cardLat) &&
    !isNaN(cardLng)
  ) {
    distanceKm = getDistanceKm(
      userLocation.latitude,
      userLocation.longitude,
      cardLat,
      cardLng
    )
  }

  const distanceText =
    distanceKm != null
      ? formatDistance(distanceKm, listing.location_name)
      : listing.location_name.split(',')[0].trim()

  const ownerName =
    listing.owner?.display_name ||
    listing.owner?.legal_name ||
    'Student Peer'

  const isOwnerVerified = listing.owner?.student_verification_status === 'verified'

  return (
    <div className="rounded-2xl bg-white border border-[#EBEBEB]/80 shadow-subtle hover:shadow-card transition-all duration-200 overflow-hidden flex flex-col group">
      {/* Photo Container */}
      <Link to={`/items/${listing.id}`} className="relative w-full aspect-square bg-[#F7F7F7] overflow-hidden block">
        <img
          src={photo}
          alt={listing.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Favorite Icon */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onFavoriteToggle?.(listing.id)
          }}
          aria-label={isFavorited ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full backdrop-blur-sm flex items-center justify-center shadow-xs transition-colors ${
            isFavorited
              ? 'bg-white text-brand-coral'
              : 'bg-white/90 text-brand-muted hover:text-brand-coral hover:bg-white'
          }`}
        >
          <span className={`material-symbols-outlined text-[18px] ${isFavorited ? 'font-fill' : ''}`}>
            favorite
          </span>
        </button>

        {/* Condition & Availability Tags on Image */}
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-heading font-bold shadow-xs bg-black/70 backdrop-blur-sm text-white">
            {listing.condition}
          </span>
          {!listing.is_available && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-heading font-bold shadow-xs bg-amber-600/90 backdrop-blur-sm text-white flex items-center gap-0.5">
              <span className="material-symbols-outlined text-[11px]">sync_alt</span>
              <span>On Loan</span>
            </span>
          )}
        </div>
      </Link>

      {/* Card Body */}
      <div className="p-3.5 flex flex-col flex-1 justify-between gap-2">
        <Link to={`/items/${listing.id}`} className="block space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-heading font-semibold text-brand-muted uppercase tracking-wide truncate">
              {listing.category}
            </span>
            {isOwnerVerified && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-heading font-bold text-brand-teal">
                <span className="material-symbols-outlined text-[12px]">verified</span>
                Verified
              </span>
            )}
          </div>

          <h3 className="font-heading text-sm sm:text-[14.5px] leading-snug font-bold text-brand-dark line-clamp-1 group-hover:text-brand-teal transition-colors">
            {listing.title}
          </h3>

          <p className="font-sans text-xs text-brand-muted flex items-center gap-1">
            <span className="material-symbols-outlined text-[13px] text-brand-teal shrink-0">near_me</span>
            <span className="truncate">{distanceText}</span>
          </p>
        </Link>

        {/* Pricing & Owner */}
        <div className="pt-2 border-t border-[#F4EFEA] flex items-center justify-between">
          <div className="flex items-baseline gap-1 font-heading">
            <span className="text-sm sm:text-base font-extrabold text-brand-dark">
              {formatRupees(listing.daily_price)}
            </span>
            <span className="font-sans text-[11px] text-brand-muted">/ day</span>
          </div>

          <div className="flex items-center gap-1.5" title={`Lender: ${ownerName}`}>
            {listing.owner?.avatar_url ? (
              <img
                src={listing.owner.avatar_url}
                alt={ownerName}
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-brand-teal-soft text-brand-teal font-heading font-bold text-[10px] flex items-center justify-center">
                {ownerName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="font-heading text-[11px] font-semibold text-brand-muted truncate max-w-[80px]">
              {ownerName.split(' ')[0]}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
