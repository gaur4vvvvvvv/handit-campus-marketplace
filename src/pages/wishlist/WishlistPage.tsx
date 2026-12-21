import React, { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ListingCard } from '../../components/listings/ListingCard'
import { useWishlist } from '../../hooks/useWishlist'
import { useAuth } from '../../hooks/useAuth'
import { useUserLocation } from '../../lib/geo'

export const WishlistPage: React.FC = () => {
  const { user } = useAuth()
  const userLocation = useUserLocation()
  const { savedListings, loading, error, toggleSave, refetchFull } = useWishlist()

  useEffect(() => {
    if (user) {
      refetchFull()
    }
  }, [user, refetchFull])

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-brand-border p-10 shadow-card flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-coral-soft text-brand-coral flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">favorite</span>
          </div>
          <h2 className="font-heading font-extrabold text-2xl text-brand-dark">Sign in to view your wishlist</h2>
          <p className="font-sans text-xs sm:text-sm text-brand-muted max-w-sm">
            Save college gear, cameras, and textbooks to your personal vault to quickly reserve them when needed.
          </p>
          <Link to="/login" className="mt-2">
            <Button variant="coral" size="md" className="font-bold">
              Sign In with Google
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Header */}
      <div className="pb-6 border-b border-brand-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="teal" size="sm" className="mb-2">
            Personal Vault
          </Badge>
          <div className="flex items-center gap-2.5">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-brand-dark tracking-tight">
              Wishlist &amp; Saved Gear
            </h1>
            {!loading && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-heading font-semibold bg-brand-coral-soft text-brand-coral">
                {savedListings.length}
              </span>
            )}
          </div>
          <p className="font-sans text-xs sm:text-sm text-brand-muted mt-1">
            Keep track of gear you want to borrow for upcoming semester projects, shoots, and labs.
          </p>
        </div>

        <Link to="/">
          <Button variant="outline" size="sm" className="text-xs font-semibold">
            ← Browse More Gear
          </Button>
        </Link>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 py-8">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white border border-brand-border/60 p-3 flex flex-col gap-3 animate-pulse"
            >
              <div className="w-full aspect-square bg-neutral-200 rounded-xl" />
              <div className="h-4 bg-neutral-200 rounded w-3/4" />
              <div className="h-3 bg-neutral-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center max-w-md mx-auto my-12">
          <span className="material-symbols-outlined text-3xl text-red-600 mb-2">cloud_off</span>
          <h3 className="font-heading font-bold text-base text-red-800">Could not load saved gear</h3>
          <p className="font-sans text-xs text-red-600 mt-1">{error}</p>
          <Button variant="outline" size="sm" className="mt-4 text-xs" onClick={() => refetchFull()}>
            Try Again
          </Button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && savedListings.length === 0 && (
        <div className="py-20 text-center max-w-md mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-brand-coral-soft text-brand-coral flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl">favorite_border</span>
          </div>
          <h3 className="font-heading font-bold text-xl text-brand-dark">Your wishlist is empty</h3>
          <p className="font-sans text-xs sm:text-sm text-brand-muted mt-1 leading-relaxed">
            Tap the heart icon on any listing in the marketplace to save cameras, calculators, tools, and gear for later.
          </p>
          <div className="mt-6">
            <Link to="/">
              <Button variant="coral" size="sm" className="font-bold text-xs">
                Browse Marketplace
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Saved Listings Grid */}
      {!loading && !error && savedListings.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 py-8">
          {savedListings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              userLocation={userLocation}
              isFavorited={true}
              onFavoriteToggle={() => toggleSave(listing.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
