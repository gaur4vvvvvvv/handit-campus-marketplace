import React, { useState, useEffect } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { ListingCard } from '../../components/listings/ListingCard'
import { useListings, type ListingSortOption } from '../../hooks/useListings'
import { useWishlist } from '../../hooks/useWishlist'
import { useAuth } from '../../hooks/useAuth'
import { useUserLocation, RADIUS_OPTIONS } from '../../lib/geo'

const CATEGORIES = [
  'All Items',
  'Books',
  'Electronics',
  'Formal Wear',
  'Sports',
  'Art',
  'Tools',
  'Instruments',
]

export const ExplorePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { isSaved, toggleSave } = useWishlist()
  const userLocation = useUserLocation()

  const urlQuery = searchParams.get('q') || ''
  const [selectedCategory, setSelectedCategory] = useState('All Items')
  const [searchInput, setSearchInput] = useState(urlQuery)
  const [searchQuery, setSearchQuery] = useState(urlQuery)
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number | undefined>(undefined)
  const [showRadiusMenu, setShowRadiusMenu] = useState(false)
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [sortBy, setSortBy] = useState<ListingSortOption>('newest')

  // Keep input/query synced with URL search params
  useEffect(() => {
    if (urlQuery !== searchQuery) {
      setSearchInput(urlQuery)
      setSearchQuery(urlQuery)
    }
  }, [urlQuery])

  const { listings, loading, error, refetch } = useListings({
    category: selectedCategory,
    searchQuery,
    maxDistanceKm: selectedRadiusKm,
    userLocation,
    onlyAvailable,
    sortBy,
  })

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = searchInput.trim()
    setSearchQuery(trimmed)
    if (trimmed) {
      setSearchParams({ q: trimmed })
    } else {
      setSearchParams({})
    }
  }

  const handleClearFilters = () => {
    setSearchInput('')
    setSearchQuery('')
    setSelectedCategory('All Items')
    setSelectedRadiusKm(undefined)
    setOnlyAvailable(false)
    setSortBy('newest')
    setSearchParams({})
  }

  const handleToggleWishlist = async (listingId: string) => {
    if (!user) {
      navigate('/login')
      return
    }
    try {
      await toggleSave(listingId)
    } catch (err) {
      console.warn('[ExplorePage] Wishlist toggle note:', err)
    }
  }

  return (
    <div className="w-full flex flex-col">
      {/* 1. HERO SEARCH SECTION */}
      <section className="relative overflow-hidden bg-[#FFF7F2] py-12 sm:py-16 px-4 sm:px-8 border-b border-brand-border/40">
        <div className="max-w-4xl mx-auto relative z-10 flex flex-col items-center text-center">
          <Badge variant="neutral" className="mb-4 bg-white/90 shadow-xs">
            <span className="text-brand-coral">✦</span>
            <span className="uppercase text-[11px] tracking-wide text-brand-dark">
              Student &amp; Neighborhood Share Exchange
            </span>
            <span className="text-brand-teal">✦</span>
          </Badge>

          <h1 className="font-heading text-3xl sm:text-5xl font-extrabold text-brand-dark tracking-tight leading-tight">
            What do you need today?
          </h1>

          <p className="font-sans text-sm sm:text-base text-brand-muted mt-2.5 max-w-xl">
            Borrow cameras, tools, textbooks, and gear from verified students and neighbors in your campus community.
          </p>

          {/* Search Bar Form */}
          <form
            onSubmit={handleSearchSubmit}
            className="w-full max-w-2xl mt-8 bg-white border border-brand-border rounded-2xl p-2.5 shadow-subtle flex flex-col sm:flex-row items-center gap-2"
          >
            <div className="flex items-center gap-2 flex-1 w-full pl-2">
              <span className="material-symbols-outlined text-brand-teal text-[22px]">search</span>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search cameras, textbooks, calculators, drills..."
                className="w-full bg-transparent outline-none font-sans text-sm text-brand-dark placeholder:text-brand-muted"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('')
                    setSearchQuery('')
                  }}
                  className="text-brand-muted hover:text-brand-dark p-1"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between w-full sm:w-auto gap-2">
              {/* Radius / Location Dropdown Trigger */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowRadiusMenu(!showRadiusMenu)}
                  className="flex items-center gap-1.5 bg-[#F8F6F4] hover:bg-[#F0EDED] px-3 py-2 rounded-xl text-xs font-heading font-medium text-brand-dark shrink-0 transition-colors"
                >
                  <span className="material-symbols-outlined text-brand-teal text-[16px]">near_me</span>
                  <span>{selectedRadiusKm ? `Within ${selectedRadiusKm} km` : 'Radius: All'}</span>
                  <span className="material-symbols-outlined text-xs text-brand-muted">arrow_drop_down</span>
                </button>

                {showRadiusMenu && (
                  <div className="absolute top-full mt-1.5 right-0 bg-white border border-brand-border rounded-2xl shadow-card p-2 z-30 min-w-[170px] text-left">
                    <p className="px-2.5 py-1 text-[10.5px] font-heading font-bold text-brand-muted uppercase tracking-wider">
                      Discovery Radius
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRadiusKm(undefined)
                        setShowRadiusMenu(false)
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-heading font-semibold transition-colors ${
                        selectedRadiusKm === undefined
                          ? 'bg-brand-teal-soft text-brand-teal font-bold'
                          : 'text-brand-dark hover:bg-neutral-50'
                      }`}
                    >
                      Entire Campus Network
                    </button>
                    {RADIUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setSelectedRadiusKm(opt.value)
                          setShowRadiusMenu(false)
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-heading font-semibold transition-colors ${
                          selectedRadiusKm === opt.value
                            ? 'bg-brand-teal-soft text-brand-teal font-bold'
                            : 'text-brand-dark hover:bg-neutral-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Button type="submit" variant="coral" size="sm" className="rounded-xl px-5 py-2.5 text-xs">
                Search
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* 2. CATEGORIES FILTER BAR & DISCOVERY TOOLBAR */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 mt-6 w-full flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar flex-1">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-2 font-heading text-xs font-semibold shrink-0 transition-all ${
                  isSelected
                    ? 'bg-brand-teal-soft text-brand-teal border border-brand-teal/30 shadow-xs'
                    : 'bg-white hover:bg-brand-teal-soft/40 hover:text-brand-teal text-brand-dark border border-brand-border'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

        {/* Filter Controls: Availability & Sorting */}
        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto">
          <button
            type="button"
            onClick={() => setOnlyAvailable(!onlyAvailable)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-heading font-semibold transition-all border ${
              onlyAvailable
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-xs'
                : 'bg-white text-brand-muted hover:text-brand-dark border-brand-border'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              {onlyAvailable ? 'check_box' : 'check_box_outline_blank'}
            </span>
            <span>Available Now</span>
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ListingSortOption)}
            className="bg-white border border-brand-border hover:border-brand-teal text-brand-dark rounded-full px-3.5 py-1.5 text-xs font-heading font-semibold outline-none cursor-pointer transition-colors"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="distance">Distance: Nearest First</option>
          </select>
        </div>
      </section>

      {/* 3. LISTINGS FEED */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-8 w-full">
        {/* Section Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-brand-dark">
                {selectedCategory === 'All Items' ? 'Available Near You' : `${selectedCategory}`}
              </h2>
              {!loading && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-heading font-semibold bg-brand-teal-soft text-brand-teal">
                  {listings.length}
                </span>
              )}
            </div>
            <p className="font-sans text-xs text-brand-muted mt-0.5">
              {searchQuery ? (
                <span>
                  Showing results for &ldquo;<strong className="text-brand-dark">{searchQuery}</strong>&rdquo;
                </span>
              ) : selectedRadiusKm ? (
                <span>Filtered within {selectedRadiusKm} km of your campus area</span>
              ) : (
                <span>Real verified student gear available for temporary borrowing</span>
              )}
            </p>
          </div>

          <Link to="/listings/new/step-1">
            <Button variant="teal" size="sm" pill className="text-xs font-bold">
              + Lend an Item
            </Button>
          </Link>
        </div>

        {/* LOADING SKELETON */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-brand-border/60 p-3 flex flex-col gap-3 animate-pulse"
              >
                <div className="w-full aspect-square bg-neutral-200 rounded-xl" />
                <div className="h-4 bg-neutral-200 rounded w-3/4" />
                <div className="h-3 bg-neutral-200 rounded w-1/2" />
                <div className="h-4 bg-neutral-200 rounded w-1/3 mt-2" />
              </div>
            ))}
          </div>
        )}

        {/* ERROR STATE */}
        {!loading && error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center max-w-md mx-auto my-6">
            <span className="material-symbols-outlined text-3xl text-red-600 mb-2">cloud_off</span>
            <h3 className="font-heading font-bold text-base text-red-800">Could not connect to marketplace</h3>
            <p className="font-sans text-xs text-red-600 mt-1">{error}</p>
            <Button variant="outline" size="sm" className="mt-4 text-xs" onClick={() => refetch()}>
              Try Again
            </Button>
          </div>
        )}

        {/* EMPTY SEARCH / FILTER STATE */}
        {!loading && !error && listings.length === 0 && (searchQuery || selectedCategory !== 'All Items' || selectedRadiusKm || onlyAvailable) && (
          <div className="bg-white rounded-2xl border border-brand-border p-12 text-center shadow-subtle max-w-lg mx-auto my-8">
            <div className="w-14 h-14 rounded-2xl bg-brand-coral-soft text-brand-coral flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl">search_off</span>
            </div>
            <h3 className="font-heading font-bold text-lg text-brand-dark">No matching items found</h3>
            <p className="font-sans text-xs text-brand-muted mt-2 max-w-md mx-auto leading-relaxed">
              We couldn&rsquo;t find any items matching your current filters. Try expanding your search radius or clearing active filters.
            </p>
            <div className="flex items-center justify-center gap-3 mt-6">
              <Button variant="outline" size="sm" className="text-xs font-semibold" onClick={handleClearFilters}>
                Clear All Filters
              </Button>
              <Link to="/listings/new/step-1">
                <Button variant="coral" size="sm" className="text-xs font-bold">
                  + Be the First to Lend
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* EMPTY MARKETPLACE (Zero listings overall) */}
        {!loading && !error && listings.length === 0 && !searchQuery && selectedCategory === 'All Items' && !selectedRadiusKm && !onlyAvailable && (
          <div className="bg-white rounded-3xl border border-brand-border p-12 text-center shadow-card max-w-lg mx-auto my-8">
            <div className="w-16 h-16 rounded-2xl bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl">storefront</span>
            </div>
            <h3 className="font-heading font-bold text-xl text-brand-dark">No items available nearby yet</h3>
            <p className="font-sans text-xs text-brand-muted mt-2 max-w-md mx-auto leading-relaxed">
              Be the first student to share gear, books, instruments, or tech with your campus community. Every item you list helps a peer avoid buying new.
            </p>
            <div className="flex items-center justify-center gap-3 mt-6">
              <Link to="/listings/new/step-1">
                <Button variant="teal" size="md" className="font-bold text-xs shadow-sm">
                  + Create First Campus Listing
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* REAL LISTINGS GRID */}
        {!loading && !error && listings.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                userLocation={userLocation}
                isFavorited={isSaved(listing.id)}
                onFavoriteToggle={() => handleToggleWishlist(listing.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
