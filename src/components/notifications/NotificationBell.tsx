import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotifications } from '../../hooks/useNotifications'
import type { NotificationType } from '../../types'

export const NotificationBell: React.FC = () => {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications()
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const getIcon = (type: NotificationType) => {
    switch (type) {
      case 'borrow_request':
        return { icon: 'outgoing_mail', bg: 'bg-brand-coral-soft text-brand-coral' }
      case 'borrow_approved':
        return { icon: 'verified', bg: 'bg-emerald-100 text-emerald-700' }
      case 'borrow_declined':
        return { icon: 'cancel', bg: 'bg-red-100 text-red-600' }
      case 'borrow_active':
        return { icon: 'sync_alt', bg: 'bg-blue-100 text-blue-700' }
      case 'borrow_returned':
        return { icon: 'assignment_turned_in', bg: 'bg-teal-100 text-teal-700' }
      case 'review_received':
        return { icon: 'star', bg: 'bg-amber-100 text-amber-600' }
      case 'chat_message':
        return { icon: 'chat', bg: 'bg-brand-teal-soft text-brand-teal' }
      default:
        return { icon: 'notifications', bg: 'bg-neutral-100 text-neutral-600' }
    }
  }

  const formatTimeAgo = (dateStr: string) => {
    const diffMs = Date.now() - new Date(dateStr).getTime()
    const diffSec = Math.floor(diffMs / 1000)
    if (diffSec < 60) return 'Just now'
    const diffMin = Math.floor(diffSec / 60)
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 7) return `${diffDays}d ago`
    return new Date(dateStr).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
  }

  const handleNotificationClick = async (notif: { id: string; link_url?: string | null; is_read: boolean }) => {
    if (!notif.is_read) {
      await markRead(notif.id)
    }
    setIsOpen(false)
    if (notif.link_url) {
      navigate(notif.link_url)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="View notifications"
        className="relative w-9 h-9 rounded-full bg-[#F8F6F4] hover:bg-[#F0EDED] border border-brand-border flex items-center justify-center text-brand-dark transition-colors"
      >
        <span className="material-symbols-outlined text-[20px] text-brand-dark">
          notifications
        </span>

        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 min-w-[18px] h-[18px] rounded-full bg-brand-coral text-white font-heading font-extrabold text-[10px] flex items-center justify-center shadow-xs animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute -right-12 sm:right-0 mt-2 w-[calc(100vw-36px)] sm:w-96 max-w-sm bg-white rounded-2xl border border-brand-border shadow-card z-50 overflow-hidden text-left animate-in fade-in duration-150">
          {/* Header */}
          <div className="px-4 py-3 border-b border-brand-border flex items-center justify-between bg-[#FAF8F5]">
            <div className="flex items-center gap-2">
              <span className="font-heading font-bold text-sm text-brand-dark">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-brand-coral-soft text-brand-coral font-heading font-bold text-[10.5px]">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-[11px] font-heading font-semibold text-brand-teal hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-brand-border/40">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <div className="w-12 h-12 rounded-full bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto mb-2.5">
                  <span className="material-symbols-outlined text-2xl">notifications_paused</span>
                </div>
                <p className="font-heading font-bold text-xs text-brand-dark">No notifications yet</p>
                <p className="font-sans text-[11px] text-brand-muted mt-0.5">
                  We&rsquo;ll notify you when someone requests, approves, or reviews your items.
                </p>
              </div>
            ) : (
              notifications.map((notif) => {
                const { icon, bg } = getIcon(notif.type)
                return (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => handleNotificationClick(notif)}
                    className={`w-full p-3.5 flex items-start gap-3 hover:bg-[#FBF9F7] text-left transition-colors relative ${
                      !notif.is_read ? 'bg-[#FFF9F5]' : 'bg-white'
                    }`}
                  >
                    {/* Icon */}
                    <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center shrink-0 mt-0.5`}>
                      <span className="material-symbols-outlined text-[17px]">{icon}</span>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <p className={`font-heading text-xs truncate ${!notif.is_read ? 'font-bold text-brand-dark' : 'font-semibold text-brand-dark'}`}>
                          {notif.title}
                        </p>
                        <span className="font-sans text-[10px] text-brand-muted shrink-0">
                          {formatTimeAgo(notif.created_at)}
                        </span>
                      </div>
                      <p className="font-sans text-[11.5px] text-brand-muted line-clamp-2 leading-snug">
                        {notif.message}
                      </p>
                    </div>

                    {/* Unread indicator dot */}
                    {!notif.is_read && (
                      <span className="w-2 h-2 rounded-full bg-brand-coral shrink-0 mt-2" />
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
