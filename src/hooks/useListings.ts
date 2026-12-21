import { useState, useEffect, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Listing } from '../types'
import { getDistanceKm, type UserLocation } from '../lib/geo'

export type ListingSortOption = 'newest' | 'price_asc' | 'price_desc' | 'distance'

interface UseListingsOptions {
  category?: string
  searchQuery?: string
  maxDistanceKm?: number
  userLocation?: UserLocation
  onlyAvailable?: boolean
  sortBy?: ListingSortOption
}

export interface UseListingsResult {
  listings: Listing[]
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useListings({
  category = 'All Items',
  searchQuery = '',
  maxDistanceKm,
  userLocation,
  onlyAvailable = false,
  sortBy = 'newest',
}: UseListingsOptions = {}): UseListingsResult {
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchListings = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setListings([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      let query = supabase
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
            rating_count
          )
        `)
        .eq('status', 'active')
        .order('created_at', { ascending: false })

      // Category filter in database
      if (category && category !== 'All Items') {
        query = query.eq('category', category as any)
      }

      // Search text filter across title, description, or category
      const trimmedSearch = searchQuery.trim()
      if (trimmedSearch) {
        query = query.or(
          `title.ilike.%${trimmedSearch}%,description.ilike.%${trimmedSearch}%,category.ilike.%${trimmedSearch}%,location_name.ilike.%${trimmedSearch}%`
        )
      }

      const { data, error: queryError } = await query

      if (queryError) {
        throw new Error(queryError.message)
      }

      let results: Listing[] = (data || []).map((item) => ({
        ...item,
        daily_price: Number(item.daily_price),
        replacement_value: item.replacement_value ? Number(item.replacement_value) : undefined,
        specs: (item.specs as Record<string, string>) || {},
        owner: Array.isArray(item.owner) ? item.owner[0] : item.owner,
      })) as unknown as Listing[]

      // Availability filter
      if (onlyAvailable) {
        results = results.filter((item) => item.is_available)
      }

      // Radius-based distance filtering and sorting
      if (userLocation && userLocation.latitude != null && userLocation.longitude != null) {
        results = results
          .map((item) => {
            let dist = Infinity
            const itemLat = item.approximate_latitude ?? item.latitude
            const itemLng = item.approximate_longitude ?? item.longitude
            if (itemLat != null && itemLng != null) {
              dist = getDistanceKm(
                userLocation.latitude,
                userLocation.longitude,
                itemLat,
                itemLng
              )
            }
            return { item, dist }
          })
          .filter(({ dist }) => {
            if (maxDistanceKm != null && dist !== Infinity) {
              // Listing must be within user's chosen radius limit
              return dist <= maxDistanceKm
            }
            return true
          })
          .sort((a, b) => {
            if (sortBy === 'distance') return a.dist - b.dist
            return 0
          })
          .map(({ item }) => item)
      }

      // Apply user-selected sort order
      if (sortBy === 'price_asc') {
        results.sort((a, b) => a.daily_price - b.daily_price)
      } else if (sortBy === 'price_desc') {
        results.sort((a, b) => b.daily_price - a.daily_price)
      } else if (sortBy === 'newest') {
        results.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      }

      setListings(results)
    } catch (err) {
      console.error('[Handit] Error loading listings:', err)
      setError((err as Error).message || 'Failed to load listings.')
      setListings([])
    } finally {
      setLoading(false)
    }
  }, [category, searchQuery, maxDistanceKm, userLocation?.latitude, userLocation?.longitude, onlyAvailable, sortBy])

  useEffect(() => {
    fetchListings()
  }, [fetchListings])

  return {
    listings,
    loading,
    error,
    refetch: fetchListings,
  }
}
