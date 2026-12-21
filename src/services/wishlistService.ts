import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Listing } from '../types'

/**
 * Retrieves the user's default wishlist ID, creating "My Favorites" if none exists.
 */
export async function getOrCreateDefaultWishlist(userId: string): Promise<string | null> {
  if (!isSupabaseConfigured || !userId) return null

  try {
    // 1. Try to find existing default wishlist
    const { data: existing, error: findError } = await supabase
      .from('wishlists')
      .select('id')
      .eq('user_id', userId)
      .eq('is_default', true)
      .maybeSingle()

    if (existing?.id) {
      return existing.id
    }

    if (findError && findError.code !== 'PGRST116') {
      console.warn('[wishlistService] Error looking up wishlist:', findError)
    }

    // 2. Fallback: try finding any wishlist for this user
    const { data: anyWishlist } = await supabase
      .from('wishlists')
      .select('id')
      .eq('user_id', userId)
      .limit(1)
      .maybeSingle()

    if (anyWishlist?.id) {
      return anyWishlist.id
    }

    // 3. Create default wishlist if none exists
    const { data: created, error: createError } = await supabase
      .from('wishlists')
      .insert({
        user_id: userId,
        name: 'My Favorites',
        is_default: true,
      })
      .select('id')
      .single()

    if (createError) {
      console.warn('[wishlistService] Could not auto-create default wishlist:', createError)
      return null
    }

    return created.id
  } catch (err) {
    console.error('[wishlistService] getOrCreateDefaultWishlist exception:', err)
    return null
  }
}

/**
 * Returns a Set of listing IDs saved in the user's default wishlist.
 */
export async function fetchUserWishlistListingIds(userId: string): Promise<Set<string>> {
  if (!isSupabaseConfigured || !userId) return new Set()

  try {
    const wishlistId = await getOrCreateDefaultWishlist(userId)
    if (!wishlistId) return new Set()

    const { data, error } = await supabase
      .from('wishlist_items')
      .select('listing_id')
      .eq('wishlist_id', wishlistId)

    if (error) {
      console.warn('[wishlistService] Error fetching wishlist item IDs:', error)
      return new Set()
    }

    return new Set((data || []).map((row) => row.listing_id))
  } catch (err) {
    console.error('[wishlistService] fetchUserWishlistListingIds exception:', err)
    return new Set()
  }
}

/**
 * Toggles a listing in the user's wishlist. Returns whether the item is now saved.
 */
export async function toggleWishlistItem(
  userId: string,
  listingId: string
): Promise<{ isSaved: boolean }> {
  if (!isSupabaseConfigured || !userId) {
    throw new Error('Please sign in to save items to your wishlist.')
  }

  const wishlistId = await getOrCreateDefaultWishlist(userId)
  if (!wishlistId) {
    throw new Error('Unable to access your personal wishlist vault.')
  }

  // Check if item is already in wishlist
  const { data: existing, error: checkErr } = await supabase
    .from('wishlist_items')
    .select('id')
    .eq('wishlist_id', wishlistId)
    .eq('listing_id', listingId)
    .maybeSingle()

  if (checkErr && checkErr.code !== 'PGRST116') {
    throw new Error(checkErr.message)
  }

  if (existing?.id) {
    // Already saved -> Remove it
    const { error: delErr } = await supabase
      .from('wishlist_items')
      .delete()
      .eq('id', existing.id)

    if (delErr) throw new Error(delErr.message)
    return { isSaved: false }
  } else {
    // Not saved -> Add it
    const { error: insErr } = await supabase
      .from('wishlist_items')
      .insert({
        wishlist_id: wishlistId,
        listing_id: listingId,
      })

    if (insErr) throw new Error(insErr.message)
    return { isSaved: true }
  }
}

/**
 * Removes an item from the user's wishlist.
 */
export async function removeWishlistItem(userId: string, listingId: string): Promise<void> {
  if (!isSupabaseConfigured || !userId) return

  const wishlistId = await getOrCreateDefaultWishlist(userId)
  if (!wishlistId) return

  const { error } = await supabase
    .from('wishlist_items')
    .delete()
    .eq('wishlist_id', wishlistId)
    .eq('listing_id', listingId)

  if (error) {
    console.warn('[wishlistService] Error removing wishlist item:', error)
  }
}

/**
 * Fetches full listing details for all items saved in the user's wishlist.
 */
export async function fetchSavedListings(userId: string): Promise<Listing[]> {
  if (!isSupabaseConfigured || !userId) return []

  try {
    const wishlistId = await getOrCreateDefaultWishlist(userId)
    if (!wishlistId) return []

    const { data, error } = await supabase
      .from('wishlist_items')
      .select(`
        id,
        listing_id,
        added_at,
        listing:listings (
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
        )
      `)
      .eq('wishlist_id', wishlistId)
      .order('added_at', { ascending: false })

    if (error) {
      console.warn('[wishlistService] Error loading saved listings:', error)
      return []
    }

    if (!data) return []

    // Map and sanitize joined listing records
    const listings: Listing[] = []
    for (const item of data) {
      const rawListing = Array.isArray(item.listing) ? item.listing[0] : item.listing
      if (rawListing) {
        listings.push({
          ...rawListing,
          daily_price: Number(rawListing.daily_price),
          replacement_value: rawListing.replacement_value ? Number(rawListing.replacement_value) : undefined,
          specs: (rawListing.specs as Record<string, string>) || {},
          owner: Array.isArray(rawListing.owner) ? rawListing.owner[0] : rawListing.owner,
        } as unknown as Listing)
      }
    }

    return listings
  } catch (err) {
    console.error('[wishlistService] fetchSavedListings exception:', err)
    return []
  }
}
