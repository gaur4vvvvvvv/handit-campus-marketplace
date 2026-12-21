import React, { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useChat } from '../../hooks/useChat'
import { Button } from '../../components/ui/Button'
import { formatRupees } from '../../lib/utils'

export const MessagesPage: React.FC = () => {
  const { conversationId: routeConversationId } = useParams<{ conversationId?: string }>()
  const [searchParams] = useSearchParams()
  const queryConversationId = searchParams.get('conversation') || searchParams.get('id')
  const conversationId = routeConversationId || queryConversationId || undefined
  const navigate = useNavigate()
  const { user } = useAuth()

  // Canonical navigation if query param was passed
  useEffect(() => {
    if (!routeConversationId && queryConversationId) {
      navigate(`/messages/${queryConversationId}`, { replace: true })
    }
  }, [routeConversationId, queryConversationId, navigate])

  const {
    conversations,
    loadingConversations,
    messages,
    loadingMessages,
    activeConversation,
    sendChatMessage,
    sending,
  } = useChat(conversationId)

  // Context resolution if listing or borrow query param was provided
  useEffect(() => {
    if (!conversationId && conversations.length > 0) {
      const listingQuery = searchParams.get('listing')
      const borrowQuery = searchParams.get('borrow')
      if (listingQuery || borrowQuery) {
        const matched = conversations.find(
          (c) =>
            (listingQuery && c.listing_id === listingQuery) ||
            (borrowQuery && c.borrow_id === borrowQuery)
        )
        if (matched) {
          navigate(`/messages/${matched.id}`, { replace: true })
        }
      }
    }
  }, [conversationId, conversations, searchParams, navigate])

  const [messageText, setMessageText] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Focus input when conversation changes
  useEffect(() => {
    if (conversationId) {
      inputRef.current?.focus()
    }
  }, [conversationId])

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!messageText.trim() || sending) return

    const text = messageText
    setMessageText('')
    try {
      await sendChatMessage(text)
    } catch (err) {
      // Restore text if failed
      setMessageText(text)
    }
  }

  const formatMessageTime = (dateStr: string) => {
    const d = new Date(dateStr)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const formatTimeAgo = (dateStr?: string | null) => {
    if (!dateStr) return ''
    const diffMs = Date.now() - new Date(dateStr).getTime()
    const diffMin = Math.floor(diffMs / 60000)
    if (diffMin < 1) return 'Just now'
    if (diffMin < 60) return `${diffMin}m`
    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) return `${diffHours}h`
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 7) return `${diffDays}d`
    return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric' })
  }

  // Filter conversations by participant name or item title
  const filteredConversations = conversations.filter((c) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    const nameMatch = c.other_user?.display_name?.toLowerCase().includes(q)
    const titleMatch = c.listing?.title?.toLowerCase().includes(q)
    return nameMatch || titleMatch
  })

  // Unauthenticated screen
  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full text-center">
        <div className="max-w-md mx-auto bg-white rounded-3xl p-8 border border-brand-border shadow-subtle space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto shadow-xs">
            <span className="material-symbols-outlined text-3xl">chat</span>
          </div>
          <h2 className="font-heading font-extrabold text-2xl text-brand-dark">Sign in to message peers</h2>
          <p className="font-sans text-xs text-brand-muted">
            Coordinate pickups, check gear condition, and message students safely within your college community.
          </p>
          <Link to="/login" className="block pt-2">
            <Button variant="teal" size="md" className="w-full font-bold">
              Sign In with Google
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full">
      {/* Header */}
      <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-brand-teal-soft text-brand-teal border border-teal-200 mb-1.5">
            <span className="material-symbols-outlined text-sm">forum</span>
            <span>Neighborhood Chat Hub</span>
            <span className="text-[10px] text-brand-coral">✦</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-brand-dark tracking-tight">
            Messages
          </h1>
          <p className="font-sans text-xs sm:text-sm text-brand-muted mt-0.5">
            Coordinate handoffs, discuss gear details, and schedule pickups safely.
          </p>
        </div>
      </div>

      {/* Main Chat Layout Container */}
      <div className="w-full bg-white rounded-3xl border border-brand-border shadow-subtle overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px] max-h-[780px] h-[calc(100vh-210px)]">
        {/* Left Column: Conversations List (Desktop always visible; Mobile visible when no conversation selected) */}
        <div
          className={`lg:col-span-4 bg-[#FAF8F5] border-r border-brand-border flex flex-col h-full overflow-hidden ${
            conversationId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search Box */}
          <div className="p-3.5 border-b border-brand-border bg-white">
            <div className="flex items-center gap-2 bg-[#F8F6F4] border border-brand-border rounded-xl px-3 py-2 text-xs text-brand-dark focus-within:border-brand-teal focus-within:bg-white transition-all">
              <span className="material-symbols-outlined text-brand-muted text-base">search</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats or gear..."
                className="w-full bg-transparent border-none outline-none font-sans text-xs placeholder:text-brand-muted"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-brand-muted hover:text-brand-dark"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              )}
            </div>
          </div>

          {/* Conversations Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-brand-border/40">
            {loadingConversations ? (
              <div className="p-8 text-center text-xs text-brand-muted">
                <span className="material-symbols-outlined text-2xl animate-spin text-brand-teal mb-2">
                  progress_activity
                </span>
                <p>Loading your conversations...</p>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-brand-muted space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto mb-2">
                  <span className="material-symbols-outlined text-2xl">chat_bubble_outline</span>
                </div>
                <p className="font-heading font-bold text-brand-dark">No conversations found</p>
                <p className="font-sans text-[11px] text-brand-muted max-w-[200px] mx-auto">
                  When you request to borrow gear or lend equipment, your chat threads appear here.
                </p>
                <Link to="/" className="inline-block pt-1">
                  <Button variant="outline" size="sm" className="text-xs">
                    Explore Gear
                  </Button>
                </Link>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === conversationId
                const otherName =
                  conv.other_user?.display_name ||
                  conv.other_user?.legal_name ||
                  'Student Peer'

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => navigate(`/messages/${conv.id}`)}
                    className={`w-full p-3.5 flex items-start gap-3 text-left transition-colors relative ${
                      isSelected
                        ? 'bg-white border-l-4 border-brand-teal shadow-2xs'
                        : 'hover:bg-white/70 bg-[#FAF8F5]'
                    }`}
                  >
                    {/* Participant Avatar */}
                    {conv.other_user?.avatar_url ? (
                      <img
                        src={conv.other_user.avatar_url}
                        alt={otherName}
                        className="w-11 h-11 rounded-full object-cover shrink-0 ring-2 ring-brand-teal-soft"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-brand-teal-soft text-brand-teal font-heading font-extrabold text-sm flex items-center justify-center shrink-0">
                        {otherName.charAt(0).toUpperCase()}
                      </div>
                    )}

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-heading font-bold text-xs text-brand-dark truncate">
                          {otherName}
                        </span>
                        <span className="font-sans text-[10.5px] text-brand-muted shrink-0">
                          {formatTimeAgo(conv.last_message_at || conv.created_at)}
                        </span>
                      </div>

                      {/* Linked item tag snippet if attached */}
                      {conv.listing && (
                        <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/80 border border-brand-border/60 text-[10px] font-heading font-semibold text-brand-teal truncate max-w-full">
                          <span className="material-symbols-outlined text-[11px]">inventory_2</span>
                          <span className="truncate">{conv.listing.title}</span>
                        </div>
                      )}

                      {/* Message preview */}
                      <p className="font-sans text-xs text-brand-muted truncate mt-0.5">
                        {conv.last_message_preview || 'No messages yet'}
                      </p>
                    </div>

                    {/* Unread Pill */}
                    {conv.unread_count > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-brand-coral text-white font-heading font-bold text-[10px] shrink-0 self-center animate-pulse">
                        {conv.unread_count}
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>

          {/* Safe Handoff Footer Note */}
          <div className="p-3 bg-white border-t border-brand-border text-[11px] text-center text-brand-muted font-sans flex items-center justify-center gap-1.5">
            <span className="material-symbols-outlined text-brand-teal text-sm">shield</span>
            <span>Never send deposits or money off-platform.</span>
          </div>
        </div>

        {/* Right Column: Active Chat Thread (Desktop always visible; Mobile visible when conversation selected) */}
        <div
          className={`lg:col-span-8 flex flex-col h-full bg-white overflow-hidden ${
            !conversationId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {conversationId ? (
            <>
              {/* Chat Thread Header */}
              <div className="px-4 py-3 border-b border-brand-border bg-[#FAF8F5] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Mobile Back Button */}
                  <button
                    type="button"
                    onClick={() => navigate('/messages')}
                    className="lg:hidden p-1.5 -ml-1 text-brand-muted hover:text-brand-dark rounded-full hover:bg-neutral-100"
                    title="Back to all chats"
                  >
                    <span className="material-symbols-outlined text-xl">arrow_back</span>
                  </button>

                  {/* Participant Avatar & Info */}
                  {activeConversation?.other_user?.avatar_url ? (
                    <img
                      src={activeConversation.other_user.avatar_url}
                      alt=""
                      className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-brand-teal-soft"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-brand-teal text-white font-heading font-bold text-sm flex items-center justify-center shrink-0">
                      {activeConversation?.other_user?.display_name?.charAt(0).toUpperCase() || 'P'}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-heading font-bold text-sm text-brand-dark truncate">
                        {activeConversation?.other_user?.display_name || 'Campus Peer'}
                      </h3>
                      {activeConversation?.other_user?.student_verification_status === 'verified' && (
                        <span className="material-symbols-outlined text-brand-teal text-xs" title="Verified Student">
                          verified
                        </span>
                      )}
                    </div>
                    <p className="font-sans text-[11px] text-brand-muted truncate">
                      {activeConversation?.other_user?.neighborhood || 'Handit Student Community'}
                    </p>
                  </div>
                </div>

                {/* Linked Listing Header Badge */}
                {activeConversation?.listing && (
                  <Link
                    to={`/items/${activeConversation.listing_id}`}
                    className="flex items-center gap-2 p-1.5 pr-2.5 rounded-xl border border-brand-border bg-white hover:border-brand-teal transition-all shrink-0 max-w-[200px]"
                  >
                    {activeConversation.listing.photo_urls?.[0] ? (
                      <img
                        src={activeConversation.listing.photo_urls[0]}
                        alt=""
                        className="w-7 h-7 rounded-lg object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-lg bg-brand-teal-soft flex items-center justify-center text-brand-teal shrink-0">
                        <span className="material-symbols-outlined text-xs">inventory_2</span>
                      </div>
                    )}
                    <div className="min-w-0 text-left">
                      <p className="font-heading font-bold text-[11px] text-brand-dark truncate leading-tight">
                        {activeConversation.listing.title}
                      </p>
                      <p className="font-sans text-[10px] text-brand-coral font-bold leading-none">
                        {formatRupees(activeConversation.listing.daily_price)}/day
                      </p>
                    </div>
                  </Link>
                )}
              </div>

              {/* Messages History Feed */}
              <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-white">
                {loadingMessages ? (
                  <div className="py-16 text-center text-xs text-brand-muted">
                    <span className="material-symbols-outlined text-2xl animate-spin text-brand-teal mb-2">
                      progress_activity
                    </span>
                    <p>Loading message history...</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-16 text-center text-xs text-brand-muted space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto mb-2">
                      <span className="material-symbols-outlined text-2xl">waving_hand</span>
                    </div>
                    <p className="font-heading font-bold text-sm text-brand-dark">Say hello!</p>
                    <p className="font-sans text-xs text-brand-muted max-w-xs mx-auto">
                      Ask questions about gear condition, coordinate the handoff time, or discuss pickup details.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMe = msg.sender_id === user?.id
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
                      >
                        {/* Other user avatar */}
                        {!isMe && (
                          <div className="w-7 h-7 rounded-full bg-brand-teal-soft text-brand-teal font-heading font-bold text-xs flex items-center justify-center shrink-0 mb-1">
                            {msg.sender?.display_name?.charAt(0).toUpperCase() || 'P'}
                          </div>
                        )}

                        <div
                          className={`max-w-[78%] sm:max-w-md rounded-2xl px-4 py-2.5 shadow-2xs space-y-1 ${
                            isMe
                              ? 'bg-brand-teal text-white rounded-br-xs'
                              : 'bg-[#F8F6F4] text-brand-dark border border-brand-border rounded-bl-xs'
                          }`}
                        >
                          <p className="font-sans text-xs sm:text-sm whitespace-pre-wrap leading-relaxed break-words">
                            {msg.content}
                          </p>
                          <div
                            className={`flex items-center justify-end gap-1 text-[9.5px] ${
                              isMe ? 'text-white/75' : 'text-brand-muted'
                            }`}
                          >
                            <span>{formatMessageTime(msg.created_at)}</span>
                            {isMe && (
                              <span className="material-symbols-outlined text-[11px]">
                                {msg.is_read ? 'done_all' : 'check'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer Input Form */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 sm:p-4 bg-[#FAF8F5] border-t border-brand-border flex items-center gap-2 shrink-0"
              >
                <div className="flex-1 relative flex items-center">
                  <input
                    ref={inputRef}
                    type="text"
                    required
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Type a message (e.g. Can we meet at the campus library?)..."
                    className="w-full h-11 pl-4 pr-10 rounded-full border border-brand-border bg-white font-sans text-xs sm:text-sm text-brand-dark placeholder:text-brand-muted shadow-2xs focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition-all"
                  />
                </div>

                <Button
                  type="submit"
                  variant="teal"
                  size="sm"
                  pill
                  disabled={!messageText.trim() || sending}
                  className="h-11 px-4 flex items-center justify-center gap-1 shadow-xs shrink-0"
                >
                  {sending ? (
                    <span className="material-symbols-outlined text-base animate-spin">
                      progress_activity
                    </span>
                  ) : (
                    <>
                      <span className="font-heading font-bold text-xs hidden sm:inline">Send</span>
                      <span className="material-symbols-outlined text-base">send</span>
                    </>
                  )}
                </Button>
              </form>
            </>
          ) : (
            /* No conversation selected placeholder */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-brand-teal-soft text-brand-teal flex items-center justify-center mb-1 shadow-xs">
                <span className="material-symbols-outlined text-3xl">chat</span>
              </div>
              <h3 className="font-heading font-extrabold text-lg text-brand-dark">
                Your Campus Gear Chats
              </h3>
              <p className="font-sans text-xs text-brand-muted max-w-sm">
                Select a conversation from the sidebar to chat in real time with lenders and borrowers.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
