import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './useAuth'
import type { Listing } from '../types'
import {
  fetchUserWishlistListingIds,
  fetchSavedListings,
  toggleWishlistItem,
  removeWishlistItem,
} from '../services/wishlistService'

export function useWishlist() {
  const { user } = useAuth()
  const [savedListingIds, setSavedListingIds] = useState<Set<string>>(new Set())
  const [savedListings, setSavedListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadSavedIds = useCallback(async () => {
    if (!user) {
      setSavedListingIds(new Set())
      return
    }
    try {
      const ids = await fetchUserWishlistListingIds(user.id)
      setSavedListingIds(ids)
    } catch (err) {
      console.warn('[useWishlist] Load IDs error:', err)
    }
  }, [user])

  const loadFullWishlist = useCallback(async () => {
    if (!user) {
      setSavedListings([])
      setSavedListingIds(new Set())
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const items = await fetchSavedListings(user.id)
      setSavedListings(items)
      setSavedListingIds(new Set(items.map((it) => it.id)))
    } catch (err) {
      console.error('[useWishlist] Load full wishlist error:', err)
      setError((err as Error).message || 'Failed to load saved items.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadSavedIds()
  }, [loadSavedIds])

  const toggleSave = useCallback(
    async (listingId: string): Promise<boolean> => {
      if (!user) {
        throw new Error('Please sign in to save items to your wishlist.')
      }

      // Optimistic update
      const wasSaved = savedListingIds.has(listingId)
      const nextIds = new Set(savedListingIds)
      if (wasSaved) {
        nextIds.delete(listingId)
      } else {
        nextIds.add(listingId)
      }
      setSavedListingIds(nextIds)

      try {
        const { isSaved } = await toggleWishlistItem(user.id, listingId)
        // Sync with actual result
        setSavedListingIds((current) => {
          const updated = new Set(current)
          if (isSaved) updated.add(listingId)
          else updated.delete(listingId)
          return updated
        })
        // If savedListings is currently populated, update it too
        if (wasSaved) {
          setSavedListings((prev) => prev.filter((item) => item.id !== listingId))
        }
        return isSaved
      } catch (err) {
        // Rollback optimistic update
        setSavedListingIds(savedListingIds)
        throw err
      }
    },
    [user, savedListingIds]
  )

  const removeSave = useCallback(
    async (listingId: string) => {
      if (!user) return
      setSavedListingIds((prev) => {
        const updated = new Set(prev)
        updated.delete(listingId)
        return updated
      })
      setSavedListings((prev) => prev.filter((item) => item.id !== listingId))
      await removeWishlistItem(user.id, listingId)
    },
    [user]
  )

  return {
    savedListingIds,
    savedListings,
    loading,
    error,
    isSaved: (id: string) => savedListingIds.has(id),
    toggleSave,
    removeSave,
    refetchIds: loadSavedIds,
    refetchFull: loadFullWishlist,
  }
}
