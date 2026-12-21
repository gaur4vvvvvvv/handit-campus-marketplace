import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { BorrowRequest, BorrowStatus, ListingPrivateLocation } from '../types'
import { createNotification } from './notificationService'

export interface CreateBorrowRequestParams {
  listingId: string
  lenderId: string
  startDate: string // YYYY-MM-DD
  endDate: string   // YYYY-MM-DD
  dailyPrice: number
  borrowerNote?: string
}

export interface DateConflictResult {
  hasConflict: boolean
  conflictingBorrow?: {
    id: string
    startDate: string
    endDate: string
    status: BorrowStatus
  }
}

/**
 * Calculates inclusive loan duration in calendar days.
 * E.g., Nov 7 to Nov 7 = 1 day, Nov 7 to Nov 9 = 3 days.
 */
export function calculateDurationDays(startDateStr: string, endDateStr: string): number {
  if (!startDateStr || !endDateStr) return 0
  const start = new Date(startDateStr)
  const end = new Date(endDateStr)
  
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0
  
  // Calculate difference in UTC days to prevent DST/timezone artifacts
  const msPerDay = 1000 * 60 * 60 * 24
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  
  if (endUtc < startUtc) return 0
  
  return Math.round((endUtc - startUtc) / msPerDay) + 1
}

/**
 * Checks whether a listing is already booked for the requested date window.
 * Only 'approved' or 'active' borrows block dates.
 */
export async function checkDateConflict(
  listingId: string,
  startDateStr: string,
  endDateStr: string
): Promise<DateConflictResult> {
  if (!isSupabaseConfigured || !listingId || !startDateStr || !endDateStr) {
    return { hasConflict: false }
  }

  try {
    // Only authenticated sessions have SELECT access on borrows table
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      return { hasConflict: false }
    }

    // Query approved or active borrows for this listing
    const { data, error } = await supabase
      .from('borrows')
      .select('id, start_date, end_date, status')
      .eq('listing_id', listingId)
      .in('status', ['approved', 'active'])

    if (error) {
      console.warn('[BorrowService] Error checking date conflict:', error.message)
      return { hasConflict: false }
    }

    if (!data || data.length === 0) {
      return { hasConflict: false }
    }

    // Overlap condition: existing.start_date <= requested.end_date AND existing.end_date >= requested.start_date
    const conflict = data.find((existing) => {
      return existing.start_date <= endDateStr && existing.end_date >= startDateStr
    })

    if (conflict) {
      return {
        hasConflict: true,
        conflictingBorrow: {
          id: conflict.id,
          startDate: conflict.start_date,
          endDate: conflict.end_date,
          status: conflict.status as BorrowStatus,
        },
      }
    }

    return { hasConflict: false }
  } catch (err) {
    console.error('[BorrowService] Unexpected error in checkDateConflict:', err)
    return { hasConflict: false }
  }
}

/**
 * Submits a new real borrow request to Supabase.
 * Validates authentication, ownership, dates, and availability conflicts.
 */
export async function createBorrowRequest(params: CreateBorrowRequestParams): Promise<BorrowRequest> {
  if (!isSupabaseConfigured) {
    throw new Error('Database connection is not configured.')
  }

  // 1. Verify authenticated user
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    throw new Error('Please sign in to submit a borrow request.')
  }

  // 2. Prevent self-borrowing
  if (user.id === params.lenderId) {
    throw new Error('You cannot borrow an item that you own.')
  }

  // 3. Validate dates
  const todayStr = new Date().toISOString().split('T')[0]
  if (params.startDate < todayStr) {
    throw new Error('Start date cannot be in the past.')
  }

  const durationDays = calculateDurationDays(params.startDate, params.endDate)
  if (durationDays < 1) {
    throw new Error('End date must be on or after start date.')
  }

  // 4. Calculate total price (₹0 fee, ₹0 deposit in current MVP)
  const totalPrice = Math.round(params.dailyPrice * durationDays * 100) / 100

  // 5. Check for overlapping approved/active bookings
  const conflict = await checkDateConflict(params.listingId, params.startDate, params.endDate)
  if (conflict.hasConflict) {
    throw new Error('This item is already booked for the selected dates. Please choose different dates.')
  }

  // 6. Insert into public.borrows
  const { data, error: insertError } = await supabase
    .from('borrows')
    .insert({
      listing_id: params.listingId,
      borrower_id: user.id,
      lender_id: params.lenderId,
      start_date: params.startDate,
      end_date: params.endDate,
      total_price: totalPrice,
      status: 'requested',
      borrower_note: params.borrowerNote?.trim() || null,
      requested_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (insertError) {
    console.error('[BorrowService] Insert error:', insertError)
    throw new Error(insertError.message || 'Failed to submit borrow request.')
  }

  // 7. Optional: Link or seed a conversation thread between borrower and lender
  try {
    const previewText = params.borrowerNote?.trim()
      ? `Borrow request: "${params.borrowerNote.trim().slice(0, 60)}..."`
      : `Requested to borrow for ${durationDays} day(s)`

    const convId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0
            const v = c === 'x' ? r : (r & 0x3) | 0x8
            return v.toString(16)
          })

    const { error: convErr } = await supabase
      .from('conversations')
      .insert({
        id: convId,
        listing_id: params.listingId,
        borrow_id: data.id,
        last_message_preview: previewText,
      })

    if (!convErr) {
      await supabase.from('conversation_members').insert({
        conversation_id: convId,
        user_id: user.id,
      })
      await supabase.from('conversation_members').insert({
        conversation_id: convId,
        user_id: params.lenderId,
      })
    }
  } catch (convErr) {
    // Non-blocking: conversation linking should not impede borrow creation
    console.warn('[BorrowService] Conversation linking note:', convErr)
  }

  // Dispatch in-app notification to lender
  try {
    createNotification({
      userId: params.lenderId,
      actorId: user.id,
      type: 'borrow_request',
      title: 'New Borrow Request',
      message: `A student requested to borrow your item for ${durationDays} day(s).`,
      linkUrl: '/activity',
    })
  } catch (notifErr) {
    console.warn('[BorrowService] Notification note:', notifErr)
  }

  return data as unknown as BorrowRequest
}

export interface EnrichedBorrowRequest extends BorrowRequest {
  privateLocation?: ListingPrivateLocation | null
}

/**
 * Fetches all borrow requests initiated by the current user (Borrower view).
 */
export async function fetchMyBorrows(userId: string): Promise<EnrichedBorrowRequest[]> {
  if (!isSupabaseConfigured || !userId) return []

  try {
    const { data, error } = await supabase
      .from('borrows')
      .select(`
        id,
        listing_id,
        borrower_id,
        lender_id,
        start_date,
        end_date,
        total_price,
        status,
        requested_at,
        approved_at,
        declined_at,
        borrowed_at,
        returned_at,
        cancelled_at,
        borrower_note,
        handoff_location_notes,
        created_at,
        listing:listings (
          id,
          title,
          category,
          condition,
          daily_price,
          location_name,
          latitude,
          longitude,
          photo_urls,
          handoff_preference,
          max_radius_km
        ),
        lender:profiles!lender_id (
          id,
          display_name,
          legal_name,
          avatar_url,
          student_verification_status,
          neighborhood,
          rating_average,
          items_lent_count
        )
      `)
      .eq('borrower_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('[BorrowService] Error fetching my borrows:', error)
      throw new Error(error.message)
    }

    const items = (data || []) as unknown as EnrichedBorrowRequest[]

    // For any borrow that is approved or active, attempt to fetch the unlocked private location
    const enrichedItems = await Promise.all(
      items.map(async (item) => {
        if (item.status === 'approved' || item.status === 'active') {
          try {
            const { data: privLoc } = await supabase
              .from('listing_private_locations')
              .select('*')
              .eq('listing_id', item.listing_id)
              .maybeSingle()

            if (privLoc) {
              return { ...item, privateLocation: privLoc as ListingPrivateLocation }
            }
          } catch (locErr) {
            console.warn('[BorrowService] Private location fetch note:', locErr)
          }
        }
        return item
      })
    )

    return enrichedItems
  } catch (err) {
    console.error('[BorrowService] Unexpected error in fetchMyBorrows:', err)
    return []
  }
}

/**
 * Fetches all incoming borrow requests on listings owned by the current user (Lender view).
 */
export async function fetchMyLends(userId: string): Promise<BorrowRequest[]> {
  if (!isSupabaseConfigured || !userId) return []

  try {
    const { data, error } = await supabase
      .from('borrows')
      .select(`
        id,
        listing_id,
        borrower_id,
        lender_id,
        start_date,
        end_date,
        total_price,
        status,
        requested_at,
        approved_at,
        declined_at,
        borrowed_at,
        returned_at,
        cancelled_at,
        borrower_note,
        handoff_location_notes,
        created_at,
        listing:listings (
          id,
          title,
          category,
          condition,
          daily_price,
          location_name,
          latitude,
          longitude,
          photo_urls,
          handoff_preference,
          max_radius_km
        ),
        borrower:profiles!borrower_id (
          id,
          display_name,
          legal_name,
          avatar_url,
          student_verification_status,
          neighborhood,
          rating_average,
          items_borrowed_count
        )
      `)
      .eq('lender_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('[BorrowService] Error fetching my lends:', error)
      throw new Error(error.message)
    }

    return (data || []) as unknown as BorrowRequest[]
  } catch (err) {
    console.error('[BorrowService] Unexpected error in fetchMyLends:', err)
    return []
  }
}

export interface UpdateBorrowStatusParams {
  borrowId: string
  newStatus: 'approved' | 'declined' | 'cancelled' | 'active' | 'returned'
  actorRole: 'lender' | 'borrower'
  handoffNotes?: string
  returnNotes?: string
}

/**
 * Transitions the borrow status following strict lifecycle rules:
 * - Lender can 'approved' or 'declined' from 'requested'.
 * - Borrower can 'cancelled' from 'requested'.
 * - Either party can mark 'active' (gear handed over) from 'approved'.
 * - Lender can mark 'returned' (gear received back in good condition) from 'active' or 'approved'.
 * Re-validates availability before approval.
 */
export async function updateBorrowStatus(params: UpdateBorrowStatusParams): Promise<BorrowRequest> {
  if (!isSupabaseConfigured) {
    throw new Error('Database connection is not configured.')
  }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    throw new Error('Authentication required.')
  }

  // 1. Fetch current borrow record
  const { data: currentBorrow, error: fetchErr } = await supabase
    .from('borrows')
    .select('id, listing_id, borrower_id, lender_id, start_date, end_date, status')
    .eq('id', params.borrowId)
    .single()

  if (fetchErr || !currentBorrow) {
    throw new Error('Borrow request not found.')
  }

  // 2. Validate actor permissions and lifecycle rules
  if (params.newStatus === 'approved') {
    if (params.actorRole !== 'lender' || currentBorrow.lender_id !== user.id) {
      throw new Error('Only the listing owner can approve this request.')
    }
    if (currentBorrow.status !== 'requested') {
      throw new Error(`Cannot approve a request with status "${currentBorrow.status}".`)
    }

    // Double check conflict before approving
    const conflict = await checkDateConflict(currentBorrow.listing_id, currentBorrow.start_date, currentBorrow.end_date)
    if (conflict.hasConflict && conflict.conflictingBorrow?.id !== currentBorrow.id) {
      throw new Error('Cannot approve: another approved booking already overlaps with these dates.')
    }

    const { data: updated, error: updateErr } = await supabase
      .from('borrows')
      .update({
        status: 'approved',
        approved_at: new Date().toISOString(),
        handoff_location_notes: params.handoffNotes?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.borrowId)
      .select()
      .single()

    if (updateErr) throw new Error(updateErr.message)

    try {
      createNotification({
        userId: currentBorrow.borrower_id,
        actorId: user.id,
        type: 'borrow_approved',
        title: 'Borrow Request Approved!',
        message: 'Your borrow request was approved. Exact pickup location is now unlocked!',
        linkUrl: `/items/${currentBorrow.listing_id}`,
      })
    } catch (notifErr) {
      console.warn('[BorrowService] Notification note:', notifErr)
    }

    return updated as unknown as BorrowRequest
  }

  if (params.newStatus === 'declined') {
    if (params.actorRole !== 'lender' || currentBorrow.lender_id !== user.id) {
      throw new Error('Only the listing owner can decline this request.')
    }
    if (currentBorrow.status !== 'requested') {
      throw new Error(`Cannot decline a request with status "${currentBorrow.status}".`)
    }

    const { data: updated, error: updateErr } = await supabase
      .from('borrows')
      .update({
        status: 'declined',
        declined_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.borrowId)
      .select()
      .single()

    if (updateErr) throw new Error(updateErr.message)

    try {
      createNotification({
        userId: currentBorrow.borrower_id,
        actorId: user.id,
        type: 'borrow_declined',
        title: 'Borrow Request Declined',
        message: 'Your borrow request was declined.',
        linkUrl: '/activity',
      })
    } catch (notifErr) {
      console.warn('[BorrowService] Notification note:', notifErr)
    }

    return updated as unknown as BorrowRequest
  }

  if (params.newStatus === 'cancelled') {
    const isBorrower = currentBorrow.borrower_id === user.id
    const isLender = currentBorrow.lender_id === user.id
    if (!isBorrower && !isLender) {
      throw new Error('Only borrow participants can cancel this request.')
    }
    if (currentBorrow.status !== 'requested' && currentBorrow.status !== 'approved') {
      throw new Error(`Cannot cancel a request with status "${currentBorrow.status}".`)
    }

    const { data: updated, error: updateErr } = await supabase
      .from('borrows')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.borrowId)
      .select()
      .single()

    if (updateErr) throw new Error(updateErr.message)
    return updated as unknown as BorrowRequest
  }

  if (params.newStatus === 'active') {
    const isBorrower = currentBorrow.borrower_id === user.id
    const isLender = currentBorrow.lender_id === user.id
    if (!isBorrower && !isLender) {
      throw new Error('Only borrow participants can mark this loan as active.')
    }
    if (currentBorrow.status !== 'approved') {
      throw new Error(`Cannot mark as active from status "${currentBorrow.status}". Request must be approved first.`)
    }

    const { data: updated, error: updateErr } = await supabase
      .from('borrows')
      .update({
        status: 'active',
        borrowed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.borrowId)
      .select()
      .single()

    if (updateErr) throw new Error(updateErr.message)

    // Mark listing as unavailable while loaned out
    try {
      await supabase
        .from('listings')
        .update({ is_available: false, updated_at: new Date().toISOString() })
        .eq('id', currentBorrow.listing_id)
    } catch (listErr) {
      console.warn('[BorrowService] Note updating listing availability:', listErr)
    }

    try {
      const otherId = currentBorrow.borrower_id === user.id ? currentBorrow.lender_id : currentBorrow.borrower_id
      createNotification({
        userId: otherId,
        actorId: user.id,
        type: 'borrow_active',
        title: 'Handover Confirmed',
        message: 'Your gear loan is now active.',
        linkUrl: '/activity',
      })
    } catch (notifErr) {
      console.warn('[BorrowService] Notification note:', notifErr)
    }

    return updated as unknown as BorrowRequest
  }

  if (params.newStatus === 'returned') {
    if (params.actorRole !== 'lender' || currentBorrow.lender_id !== user.id) {
      throw new Error('Only the listing owner can confirm the return of the item.')
    }
    if (currentBorrow.status !== 'active' && currentBorrow.status !== 'approved') {
      throw new Error(`Cannot mark as returned from status "${currentBorrow.status}".`)
    }

    const { data: updated, error: updateErr } = await supabase
      .from('borrows')
      .update({
        status: 'returned',
        returned_at: new Date().toISOString(),
        condition_return_notes: params.returnNotes?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.borrowId)
      .select()
      .single()

    if (updateErr) throw new Error(updateErr.message)

    // Mark listing as available again
    try {
      await supabase
        .from('listings')
        .update({ is_available: true, updated_at: new Date().toISOString() })
        .eq('id', currentBorrow.listing_id)
    } catch (listErr) {
      console.warn('[BorrowService] Note restoring listing availability:', listErr)
    }

    try {
      createNotification({
        userId: currentBorrow.borrower_id,
        actorId: user.id,
        type: 'borrow_returned',
        title: 'Return Completed',
        message: 'Return confirmed. Please leave a review for the lender!',
        linkUrl: '/activity',
      })
    } catch (notifErr) {
      console.warn('[BorrowService] Notification note:', notifErr)
    }

    return updated as unknown as BorrowRequest
  }

  throw new Error(`Unsupported status transition to "${params.newStatus}".`)
}

/**
 * Convenience helper to mark an approved borrow as active (handoff confirmed).
 */
export async function markAsHandedOver(borrowId: string, role: 'lender' | 'borrower' = 'lender'): Promise<BorrowRequest> {
  return updateBorrowStatus({
    borrowId,
    newStatus: 'active',
    actorRole: role,
  })
}

/**
 * Convenience helper for lender to confirm receipt of returned gear, completing the transaction.
 */
export async function markAsReturned(borrowId: string, returnNotes?: string): Promise<BorrowRequest> {
  return updateBorrowStatus({
    borrowId,
    newStatus: 'returned',
    actorRole: 'lender',
    returnNotes,
  })
}

/**
 * Checks if the current authenticated user has an approved or active borrow for a given listing.
 * If yes, returns the borrow record (which authorizes revealing exact pickup coordinates).
 */
export async function getApprovedBorrowForListing(
  listingId: string,
  userId: string
): Promise<BorrowRequest | null> {
  if (!isSupabaseConfigured || !listingId || !userId) return null

  try {
    const { data, error } = await supabase
      .from('borrows')
      .select('*')
      .eq('listing_id', listingId)
      .eq('borrower_id', userId)
      .in('status', ['approved', 'active'])
      .maybeSingle()

    if (error || !data) return null
    return data as unknown as BorrowRequest
  } catch (err) {
    console.warn('[BorrowService] Error checking approved borrow:', err)
    return null
  }
}

/**
 * Fetches private location details for a listing if authorized (owner or approved borrower).
 */
export async function fetchListingPrivateLocation(
  listingId: string
): Promise<ListingPrivateLocation | null> {
  if (!isSupabaseConfigured || !listingId) return null

  try {
    const { data, error } = await supabase
      .from('listing_private_locations')
      .select('*')
      .eq('listing_id', listingId)
      .maybeSingle()

    if (error || !data) return null
    return data as ListingPrivateLocation
  } catch (err) {
    console.warn('[BorrowService] Error fetching private location:', err)
    return null
  }
}
