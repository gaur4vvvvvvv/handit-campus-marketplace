import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Review, UserProfile } from '../types'
import { createNotification } from './notificationService'

export interface CreateReviewParams {
  borrowId: string
  revieweeId: string
  rating: number
  comment: string
  role: 'borrower_to_lender' | 'lender_to_borrower'
}

/**
 * Submits a new two-way review for a completed (returned) borrow transaction.
 * Enforces ownership, valid rating (1-5), and character length (10-1000).
 * Prevents duplicate reviews via database unique constraint.
 */
export async function createReview(params: CreateReviewParams): Promise<Review> {
  if (!isSupabaseConfigured) {
    throw new Error('Database connection is not configured.')
  }

  // 1. Verify authenticated user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    throw new Error('You must be signed in to submit a review.')
  }

  // 2. Validate input parameters
  const roundedRating = Math.round(params.rating)
  if (roundedRating < 1 || roundedRating > 5) {
    throw new Error('Rating must be an integer between 1 and 5 stars.')
  }

  const trimmedComment = params.comment.trim()
  if (trimmedComment.length < 10) {
    throw new Error('Please provide at least 10 characters in your review feedback.')
  }
  if (trimmedComment.length > 1000) {
    throw new Error('Review comment cannot exceed 1000 characters.')
  }

  if (user.id === params.revieweeId) {
    throw new Error('You cannot review yourself.')
  }

  // 3. Insert review into public.reviews
  const { data, error } = await supabase
    .from('reviews')
    .insert({
      borrow_id: params.borrowId,
      reviewer_id: user.id,
      reviewee_id: params.revieweeId,
      rating: roundedRating,
      comment: trimmedComment,
      role: params.role,
    })
    .select(`
      id,
      borrow_id,
      reviewer_id,
      reviewee_id,
      rating,
      comment,
      role,
      created_at,
      reviewer:profiles!reviewer_id (
        id,
        display_name,
        legal_name,
        avatar_url,
        student_verification_status,
        neighborhood
      )
    `)
    .single()

  if (error) {
    // Check for PostgreSQL unique constraint error code 23505
    if (error.code === '23505' || error.message.includes('unique_borrow_reviewer')) {
      throw new Error('You have already submitted a review for this transaction.')
    }
    console.error('[ReviewService] Error creating review:', error)
    throw new Error(error.message || 'Failed to submit review.')
  }

    // Dispatch in-app notification to reviewee
    try {
      createNotification({
        userId: params.revieweeId,
        actorId: user.id,
        type: 'review_received',
        title: 'New Review Received',
        message: `A peer left you a ${roundedRating}-star review!`,
        linkUrl: '/profile',
      })
    } catch (notifErr) {
      console.warn('[ReviewService] Notification note:', notifErr)
    }

    return {
      ...data,
      reviewer: Array.isArray(data.reviewer) ? data.reviewer[0] : (data.reviewer as unknown as UserProfile),
    } as unknown as Review
}

/**
 * Fetches all reviews received by a particular user.
 */
export async function fetchReviewsForUser(userId: string): Promise<Review[]> {
  if (!isSupabaseConfigured || !userId) return []

  try {
    const { data, error } = await supabase
      .from('reviews')
      .select(`
        id,
        borrow_id,
        reviewer_id,
        reviewee_id,
        rating,
        comment,
        role,
        created_at,
        reviewer:profiles!reviewer_id (
          id,
          display_name,
          legal_name,
          avatar_url,
          student_verification_status,
          neighborhood
        )
      `)
      .eq('reviewee_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.warn('[ReviewService] Note fetching reviews for user:', error.message)
      return []
    }

    return (data || []).map((row) => ({
      ...row,
      reviewer: Array.isArray(row.reviewer) ? row.reviewer[0] : (row.reviewer as unknown as UserProfile),
    })) as unknown as Review[]
  } catch (err) {
    console.error('[ReviewService] Unexpected error in fetchReviewsForUser:', err)
    return []
  }
}

/**
 * Checks whether the current user has already submitted a review for a given borrow.
 */
export async function checkExistingReview(borrowId: string, reviewerId: string): Promise<Review | null> {
  if (!isSupabaseConfigured || !borrowId || !reviewerId) return null

  try {
    const { data, error } = await supabase
      .from('reviews')
      .select('id, borrow_id, reviewer_id, reviewee_id, rating, comment, role, created_at')
      .eq('borrow_id', borrowId)
      .eq('reviewer_id', reviewerId)
      .maybeSingle()

    if (error || !data) return null
    return data as Review
  } catch (err) {
    console.warn('[ReviewService] Note checking existing review:', err)
    return null
  }
}
