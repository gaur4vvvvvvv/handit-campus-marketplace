import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './useAuth'
import type { AppNotification } from '../types'
import {
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../services/notificationService'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export function useNotifications() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(false)

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([])
      return
    }

    setLoading(true)
    try {
      const data = await fetchNotifications(user.id)
      setNotifications(data)
    } catch (err) {
      console.warn('[useNotifications] Load error:', err)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadNotifications()

    if (!user || !isSupabaseConfigured) return

    // 1. Supabase Realtime channel for borrows (so borrow requests & approvals trigger instant updates)
    const borrowChannel = supabase
      .channel(`realtime-borrows-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'borrows' },
        () => {
          loadNotifications()
        }
      )
      .subscribe()

    // 2. Supabase Realtime channel for notifications table (if created remotely)
    const notifChannel = supabase
      .channel(`realtime-notifs-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          loadNotifications()
        }
      )
      .subscribe()

    // 3. Window event listener for client-dispatched events in current session
    const handleLocalDispatch = () => {
      loadNotifications()
    }
    window.addEventListener('handit:notification', handleLocalDispatch)

    // 4. Polling fallback every 15 seconds
    const interval = setInterval(() => {
      loadNotifications()
    }, 15000)

    return () => {
      supabase.removeChannel(borrowChannel)
      supabase.removeChannel(notifChannel)
      window.removeEventListener('handit:notification', handleLocalDispatch)
      clearInterval(interval)
    }
  }, [user, loadNotifications])

  const markRead = useCallback(
    async (id: string) => {
      if (!user) return
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      )
      await markNotificationAsRead(user.id, id)
    },
    [user]
  )

  const markAllRead = useCallback(async () => {
    if (!user) return
    const ids = notifications.map((n) => n.id)
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    await markAllNotificationsAsRead(user.id, ids)
  }, [user, notifications])

  const unreadCount = notifications.filter((n) => !n.is_read).length

  return {
    notifications,
    unreadCount,
    loading,
    markRead,
    markAllRead,
    refetch: loadNotifications,
  }
}
