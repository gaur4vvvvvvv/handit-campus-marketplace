import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { AppNotification, NotificationType } from '../types'

/**
 * Storage helpers to persist read status per user across browser sessions
 */
function getReadSet(userId: string): Set<string> {
  if (typeof window === 'undefined' || !userId) return new Set()
  try {
    const raw = localStorage.getItem(`handit_read_notifs_${userId}`)
    if (raw) {
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) return new Set(arr)
    }
  } catch (e) {
    console.warn('[notificationService] Failed reading readSet from localStorage:', e)
  }
  return new Set()
}

function saveReadSet(userId: string, readSet: Set<string>): void {
  if (typeof window === 'undefined' || !userId) return
  try {
    localStorage.setItem(`handit_read_notifs_${userId}`, JSON.stringify(Array.from(readSet)))
  } catch (e) {
    console.warn('[notificationService] Failed saving readSet to localStorage:', e)
  }
}

/**
 * Fetches recent notifications for an authenticated user.
 * 1. Checks public.notifications table in Supabase.
 * 2. If table is not migrated yet (or empty), derives real notifications directly from
 *    real Supabase borrows and reviews records belonging to the authenticated user.
 */
export async function fetchNotifications(userId: string): Promise<AppNotification[]> {
  if (!isSupabaseConfigured || !userId) return []

  const readSet = getReadSet(userId)
  const notifications: AppNotification[] = []

  // 1. Attempt to fetch from public.notifications if the table exists remotely
  try {
    const { data: dbData, error: dbErr } = await supabase
      .from('notifications')
      .select('id, user_id, actor_id, type, title, message, link_url, is_read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30)

    if (!dbErr && dbData && dbData.length > 0) {
      for (const item of dbData) {
        const isRead = item.is_read || readSet.has(item.id)
        notifications.push({
          id: item.id,
          user_id: item.user_id,
          actor_id: item.actor_id,
          type: item.type as NotificationType,
          title: item.title,
          message: item.message,
          link_url: item.link_url,
          is_read: isRead,
          created_at: item.created_at,
        })
      }
    }
  } catch (err) {
    console.warn('[notificationService] db notifications fetch note:', err)
  }

  // 2. Fetch and derive notifications from real Supabase borrows and reviews records
  try {
    // A. Borrows where current user is the Lender (incoming requests, active loans, returns)
    const { data: lenderBorrows, error: lenderErr } = await supabase
      .from('borrows')
      .select(`
        id,
        listing_id,
        borrower_id,
        lender_id,
        status,
        requested_at,
        approved_at,
        borrowed_at,
        returned_at,
        created_at,
        listing:listings (id, title),
        borrower:profiles!borrower_id (id, display_name, legal_name)
      `)
      .eq('lender_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)

    if (!lenderErr && lenderBorrows) {
      for (const b of lenderBorrows as any[]) {
        const itemTitle = b.listing?.title || 'your item'
        const borrowerName = b.borrower?.display_name || b.borrower?.legal_name || 'A student'

        if (b.status === 'requested') {
          const notifId = `req-${b.id}`
          if (!notifications.some((n) => n.id === notifId)) {
            notifications.push({
              id: notifId,
              user_id: userId,
              actor_id: b.borrower_id,
              type: 'borrow_request',
              title: 'New Borrow Request',
              message: `${borrowerName} requested to borrow "${itemTitle}".`,
              link_url: '/activity',
              is_read: readSet.has(notifId),
              created_at: b.requested_at || b.created_at,
            })
          }
        } else if (b.status === 'returned') {
          const notifId = `ret-${b.id}`
          if (!notifications.some((n) => n.id === notifId)) {
            notifications.push({
              id: notifId,
              user_id: userId,
              actor_id: b.borrower_id,
              type: 'borrow_returned',
              title: 'Item Returned',
              message: `Return confirmed for "${itemTitle}". Don't forget to review ${borrowerName}!`,
              link_url: '/activity',
              is_read: readSet.has(notifId),
              created_at: b.returned_at || b.created_at,
            })
          }
        }
      }
    }

    // B. Borrows where current user is the Borrower (approvals, declines, active handover)
    const { data: borrowerBorrows, error: borrowerErr } = await supabase
      .from('borrows')
      .select(`
        id,
        listing_id,
        borrower_id,
        lender_id,
        status,
        requested_at,
        approved_at,
        declined_at,
        borrowed_at,
        returned_at,
        created_at,
        listing:listings (id, title),
        lender:profiles!lender_id (id, display_name, legal_name)
      `)
      .eq('borrower_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)

    if (!borrowerErr && borrowerBorrows) {
      for (const b of borrowerBorrows as any[]) {
        const itemTitle = b.listing?.title || 'the item'
        const lenderName = b.lender?.display_name || b.lender?.legal_name || 'Lender'

        if (b.status === 'approved') {
          const notifId = `app-${b.id}`
          if (!notifications.some((n) => n.id === notifId)) {
            notifications.push({
              id: notifId,
              user_id: userId,
              actor_id: b.lender_id,
              type: 'borrow_approved',
              title: 'Borrow Request Approved!',
              message: `${lenderName} approved your request for "${itemTitle}". Exact pickup location is now unlocked!`,
              link_url: `/items/${b.listing_id}`,
              is_read: readSet.has(notifId),
              created_at: b.approved_at || b.created_at,
            })
          }
        } else if (b.status === 'declined') {
          const notifId = `dec-${b.id}`
          if (!notifications.some((n) => n.id === notifId)) {
            notifications.push({
              id: notifId,
              user_id: userId,
              actor_id: b.lender_id,
              type: 'borrow_declined',
              title: 'Borrow Request Declined',
              message: `${lenderName} was unable to accept your request for "${itemTitle}".`,
              link_url: '/activity',
              is_read: readSet.has(notifId),
              created_at: b.declined_at || b.created_at,
            })
          }
        } else if (b.status === 'active') {
          const notifId = `act-${b.id}`
          if (!notifications.some((n) => n.id === notifId)) {
            notifications.push({
              id: notifId,
              user_id: userId,
              actor_id: b.lender_id,
              type: 'borrow_active',
              title: 'Handover Confirmed',
              message: `Your loan for "${itemTitle}" is now active. Enjoy!`,
              link_url: '/activity',
              is_read: readSet.has(notifId),
              created_at: b.borrowed_at || b.created_at,
            })
          }
        }
      }
    }

    // C. Reviews where current user is the Reviewee
    const { data: reviews, error: reviewErr } = await supabase
      .from('reviews')
      .select(`
        id,
        reviewer_id,
        reviewee_id,
        rating,
        comment,
        created_at,
        reviewer:profiles!reviewer_id (id, display_name, legal_name)
      `)
      .eq('reviewee_id', userId)
      .order('created_at', { ascending: false })
      .limit(10)

    if (!reviewErr && reviews) {
      for (const r of reviews as any[]) {
        const reviewerName = r.reviewer?.display_name || r.reviewer?.legal_name || 'A student'
        const notifId = `rev-${r.id}`
        if (!notifications.some((n) => n.id === notifId)) {
          notifications.push({
            id: notifId,
            user_id: userId,
            actor_id: r.reviewer_id,
            type: 'review_received',
            title: 'New Review Received',
            message: `${reviewerName} gave you a ${r.rating}-star review!`,
            link_url: '/profile',
            is_read: readSet.has(notifId),
            created_at: r.created_at,
          })
        }
      }
    }
  } catch (err) {
    console.warn('[notificationService] Derived notifications note:', err)
  }

  // Sort descending by created_at
  notifications.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  return notifications
}

/**
 * Marks a single notification as read.
 */
export async function markNotificationAsRead(userId: string, notificationId: string): Promise<void> {
  if (!userId || !notificationId) return

  // Update local readSet
  const readSet = getReadSet(userId)
  readSet.add(notificationId)
  saveReadSet(userId, readSet)

  // If notificationId is a UUID in public.notifications, update remote row
  if (isSupabaseConfigured && !notificationId.startsWith('req-') && !notificationId.startsWith('app-') && !notificationId.startsWith('dec-') && !notificationId.startsWith('act-') && !notificationId.startsWith('ret-') && !notificationId.startsWith('rev-')) {
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
    } catch (err) {
      console.warn('[notificationService] Remote markRead error:', err)
    }
  }
}

/**
 * Marks all notifications for a user as read.
 */
export async function markAllNotificationsAsRead(userId: string, notificationIds: string[]): Promise<void> {
  if (!userId) return

  const readSet = getReadSet(userId)
  for (const id of notificationIds) {
    readSet.add(id)
  }
  saveReadSet(userId, readSet)

  if (isSupabaseConfigured) {
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false)
    } catch (err) {
      console.warn('[notificationService] Remote markAllRead error:', err)
    }
  }
}

/**
 * Dispatches a notification to a user.
 */
export async function createNotification(params: {
  userId: string
  actorId?: string
  type: NotificationType
  title: string
  message: string
  linkUrl?: string
}): Promise<void> {
  if (!params.userId) return

  // 1. Attempt remote insert if table exists
  if (isSupabaseConfigured) {
    try {
      await supabase.from('notifications').insert({
        user_id: params.userId,
        actor_id: params.actorId || null,
        type: params.type as any,
        title: params.title,
        message: params.message,
        link_url: params.linkUrl || null,
        is_read: false,
      })
    } catch (err) {
      // Non-blocking
    }
  }

  // 2. Broadcast local event for immediate reactivity
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('handit:notification', {
        detail: params,
      })
    )
  }
}
