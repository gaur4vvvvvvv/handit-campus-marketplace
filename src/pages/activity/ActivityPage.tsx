import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../hooks/useAuth'
import { useBorrows } from '../../hooks/useBorrows'
import { formatRupees } from '../../lib/utils'
import { calculateDurationDays, type EnrichedBorrowRequest } from '../../services/borrowService'
import type { BorrowRequest, BorrowStatus } from '../../types'
import { BORROW_STATUS_LABELS } from '../../types'
import { ReviewModal } from '../../components/reviews/ReviewModal'
import { checkExistingReview } from '../../services/reviewService'
import { getOrCreateConversation } from '../../services/chatService'

type ActivityTab = 'all' | 'borrows' | 'lends'

interface UnifiedActivityItem {
  id: string
  borrow: EnrichedBorrowRequest | BorrowRequest
  role: 'borrower' | 'lender'
}

export const ActivityPage: React.FC = () => {
  const { user } = useAuth()
  const {
    myBorrows,
    myLends,
    loading,
    error,
    actionLoadingId,
    approveBorrow,
    declineBorrow,
    cancelBorrow,
    markHandedOver,
    markReturned,
    refetch,
  } = useBorrows()

  const [activeTab, setActiveTab] = useState<ActivityTab>('all')
  const [actionError, setActionError] = useState<string | null>(null)
  const [handoffNotesModal, setHandoffNotesModal] = useState<{ borrowId: string } | null>(null)
  const [handoffNotesInput, setHandoffNotesInput] = useState('')
  const [returnModal, setReturnModal] = useState<{ borrowId: string; itemTitle: string } | null>(null)
  const [returnNotesInput, setReturnNotesInput] = useState('')
  const [reviewModal, setReviewModal] = useState<{
    borrowId: string
    revieweeId: string
    revieweeName: string
    listingTitle: string
    role: 'borrower_to_lender' | 'lender_to_borrower'
  } | null>(null)
  const [reviewedBorrowIds, setReviewedBorrowIds] = useState<Set<string>>(new Set())
  const navigate = useNavigate()
  const [chatStartingId, setChatStartingId] = useState<string | null>(null)

  const handleChatWithPeer = async (borrow: EnrichedBorrowRequest | BorrowRequest, role: 'borrower' | 'lender') => {
    if (!user) return
    const peerId = role === 'borrower' ? borrow.lender_id : borrow.borrower_id
    setChatStartingId(borrow.id)
    try {
      const convId = await getOrCreateConversation({
        currentUserId: user.id,
        participantId: peerId,
        listingId: borrow.listing_id,
        borrowId: borrow.id,
      })
      navigate(`/messages/${convId}`)
    } catch (err: unknown) {
      console.error('[ActivityPage] Error starting chat:', err)
      const message = err instanceof Error ? err.message : 'Failed to start conversation'
      setActionError(`Could not open conversation: ${message}`)
    } finally {
      setChatStartingId(null)
    }
  }

  // Track which returned borrows have already been reviewed by the current user
  useEffect(() => {
    async function checkReviews() {
      if (!user) return
      const returnedBorrows = [...myBorrows, ...myLends].filter((b) => b.status === 'returned')
      if (returnedBorrows.length === 0) return

      const reviewedSet = new Set<string>()
      await Promise.all(
        returnedBorrows.map(async (b) => {
          const rev = await checkExistingReview(b.id, user.id)
          if (rev) {
            reviewedSet.add(b.id)
          }
        })
      )
      setReviewedBorrowIds(reviewedSet)
    }
    checkReviews()
  }, [user, myBorrows, myLends])

  // Count metrics
  const activeBorrowsCount = myBorrows.filter(
    (b) => b.status === 'approved' || b.status === 'active'
  ).length

  const pendingLendsCount = myLends.filter(
    (l) => l.status === 'requested'
  ).length

  // Compile unified list with unique keys per role
  const unifiedItems: UnifiedActivityItem[] = [
    ...myBorrows.map((b) => ({ id: `borrower-${b.id}`, borrow: b, role: 'borrower' as const })),
    ...myLends.map((l) => ({ id: `lender-${l.id}`, borrow: l, role: 'lender' as const })),
  ].sort(
    (a, b) =>
      new Date(b.borrow.created_at).getTime() - new Date(a.borrow.created_at).getTime()
  )

  const displayedItems: UnifiedActivityItem[] =
    activeTab === 'all'
      ? unifiedItems
      : activeTab === 'borrows'
      ? myBorrows.map((b) => ({ id: `borrower-${b.id}`, borrow: b, role: 'borrower' as const }))
      : myLends.map((l) => ({ id: `lender-${l.id}`, borrow: l, role: 'lender' as const }))

  const formatDate = (dateStr: string) => {
    if (!dateStr) return ''
    const d = new Date(dateStr + 'T00:00:00')
    return d.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  }

  const getStatusBadge = (status: BorrowStatus) => {
    switch (status) {
      case 'requested':
        return <Badge variant="coral" size="sm">{BORROW_STATUS_LABELS.requested}</Badge>
      case 'approved':
        return <Badge variant="teal" size="sm">{BORROW_STATUS_LABELS.approved}</Badge>
      case 'active':
        return (
          <Badge variant="teal" size="sm" className="bg-blue-50 text-blue-700 border-blue-200">
            {BORROW_STATUS_LABELS.active}
          </Badge>
        )
      case 'returned':
        return <Badge variant="neutral" size="sm">{BORROW_STATUS_LABELS.returned}</Badge>
      case 'declined':
        return <Badge variant="neutral" size="sm" className="bg-red-50 text-red-700 border-red-200">{BORROW_STATUS_LABELS.declined}</Badge>
      case 'cancelled':
        return <Badge variant="neutral" size="sm">{BORROW_STATUS_LABELS.cancelled}</Badge>
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>
    }
  }

  const handleApproveConfirm = async () => {
    if (!handoffNotesModal) return
    setActionError(null)
    try {
      await approveBorrow(handoffNotesModal.borrowId, handoffNotesInput)
      setHandoffNotesModal(null)
      setHandoffNotesInput('')
    } catch (err) {
      setActionError((err as Error).message || 'Failed to approve request.')
    }
  }

  const handleDeclineClick = async (borrowId: string) => {
    if (!window.confirm('Are you sure you want to decline this borrow request?')) return
    setActionError(null)
    try {
      await declineBorrow(borrowId)
    } catch (err) {
      setActionError((err as Error).message || 'Failed to decline request.')
    }
  }

  const handleCancelClick = async (borrowId: string) => {
    if (!window.confirm('Are you sure you want to cancel your borrow request?')) return
    setActionError(null)
    try {
      await cancelBorrow(borrowId)
    } catch (err) {
      setActionError((err as Error).message || 'Failed to cancel request.')
    }
  }

  const handleHandoverClick = async (borrowId: string, role: 'borrower' | 'lender') => {
    if (!window.confirm('Confirm that the gear has been handed over at the agreed meetup location?')) return
    setActionError(null)
    try {
      await markHandedOver(borrowId, role)
    } catch (err) {
      setActionError((err as Error).message || 'Failed to update handoff status.')
    }
  }

  const handleReturnConfirm = async () => {
    if (!returnModal) return
    setActionError(null)
    try {
      await markReturned(returnModal.borrowId, returnNotesInput)
      setReturnModal(null)
      setReturnNotesInput('')
    } catch (err) {
      setActionError((err as Error).message || 'Failed to confirm return.')
    }
  }

  // Not signed in state
  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-brand-border p-10 shadow-card flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-teal-soft text-brand-teal flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">sync_alt</span>
          </div>
          <h2 className="font-heading font-extrabold text-2xl text-brand-dark">Sign In to View Activity</h2>
          <p className="font-sans text-xs sm:text-sm text-brand-muted max-w-md">
            Sign in with your verified college account to track your borrowed equipment, respond to lending requests, and access unlocked pickup addresses.
          </p>
          <Link to="/login" className="mt-2">
            <Button variant="teal" size="lg" className="font-bold">
              Sign In to Handit →
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Header */}
      <div className="pb-6 border-b border-brand-border flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <Badge variant="teal" size="sm" className="mb-2">
            Neighborhood Exchange Hub
          </Badge>
          <h1 className="font-heading font-extrabold text-3xl text-brand-dark tracking-tight">
            Borrows &amp; Lends Activity
          </h1>
          <p className="font-sans text-sm text-brand-muted mt-1">
            Keep track of the items you are borrowing and lending within your student community.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="teal" size="md">
            {activeBorrowsCount} Active {activeBorrowsCount === 1 ? 'Borrow' : 'Borrows'}
          </Badge>
          <Badge variant={pendingLendsCount > 0 ? 'coral' : 'neutral'} size="md">
            {pendingLendsCount} Pending {pendingLendsCount === 1 ? 'Lend' : 'Lends'}
          </Badge>
        </div>
      </div>

      {/* Global Error Banner */}
      {(error || actionError) && (
        <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{error || actionError}</span>
          </div>
          <button
            onClick={() => setActionError(null)}
            className="text-red-500 hover:text-red-800 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-6 mt-6 border-b border-brand-border pb-2 text-sm font-heading font-semibold">
        <button
          onClick={() => setActiveTab('all')}
          className={`pb-2 relative transition-colors ${
            activeTab === 'all'
              ? 'text-brand-teal after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-brand-teal'
              : 'text-brand-muted hover:text-brand-dark'
          }`}
        >
          All Activity ({unifiedItems.length})
        </button>
        <button
          onClick={() => setActiveTab('borrows')}
          className={`pb-2 relative transition-colors ${
            activeTab === 'borrows'
              ? 'text-brand-teal after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-brand-teal'
              : 'text-brand-muted hover:text-brand-dark'
          }`}
        >
          My Borrows ({myBorrows.length})
        </button>
        <button
          onClick={() => setActiveTab('lends')}
          className={`pb-2 relative transition-colors ${
            activeTab === 'lends'
              ? 'text-brand-teal after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-brand-teal'
              : 'text-brand-muted hover:text-brand-dark'
          }`}
        >
          My Lends ({myLends.length})
        </button>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="py-12 space-y-4 max-w-4xl">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-neutral-100 rounded-3xl animate-pulse" />
          ))}
        </div>
      ) : displayedItems.length === 0 ? (
        /* Empty State */
        <div className="py-16 text-center max-w-md mx-auto">
          <div className="w-16 h-16 rounded-full bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined text-3xl">sync_alt</span>
          </div>
          <h3 className="font-heading font-bold text-lg text-brand-dark">
            {activeTab === 'borrows'
              ? 'No borrow requests yet'
              : activeTab === 'lends'
              ? 'No incoming lend requests'
              : 'No activity records found'}
          </h3>
          <p className="font-sans text-xs text-brand-muted mt-1 leading-relaxed">
            {activeTab === 'borrows'
              ? 'Explore gear on campus and request items you need for your courses or creative projects.'
              : activeTab === 'lends'
              ? 'When a peer requests to borrow your gear, their request will appear here for you to approve.'
              : 'When you request an item or accept a peer’s borrow request, your loan pipeline will appear here.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/">
              <Button variant="teal" size="md">
                Browse Campus Gear
              </Button>
            </Link>
            <Link to="/listings/new">
              <Button variant="outline" size="md">
                List an Item
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        /* List of Activity Cards */
        <div className="mt-6 space-y-4 max-w-5xl">
          {displayedItems.map(({ id: itemId, borrow, role }) => {
            const isBorrower = role === 'borrower'
            const isLender = role === 'lender'
            const duration = calculateDurationDays(borrow.start_date, borrow.end_date)
            const isPendingAction = actionLoadingId === borrow.id

            // Peer counterparty information
            const peer = isBorrower
              ? (borrow as EnrichedBorrowRequest).lender
              : (borrow as BorrowRequest).borrower

            const peerName =
              peer?.display_name ||
              peer?.legal_name ||
              (isBorrower ? 'Lender' : 'Borrower')

            const isPeerVerified = peer?.student_verification_status === 'verified'
            const listing = borrow.listing

            // Check if exact location is unlocked for borrower
            const enrichedBorrow = borrow as EnrichedBorrowRequest
            const hasUnlockedLocation =
              isBorrower &&
              (borrow.status === 'approved' || borrow.status === 'active') &&
              Boolean(enrichedBorrow.privateLocation?.exact_address)

            return (
              <div
                key={itemId}
                className="bg-white rounded-3xl p-5 sm:p-6 border border-brand-border shadow-subtle hover:border-brand-teal/30 transition-all space-y-4"
              >
                {/* Top Row: Role Badge & Status */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-heading font-bold ${
                        isBorrower
                          ? 'bg-brand-teal-soft text-brand-teal border border-teal-200'
                          : 'bg-brand-coral-soft text-brand-coral border border-coral-200'
                      }`}
                    >
                      <span className="material-symbols-outlined text-xs">
                        {isBorrower ? 'shopping_bag' : 'storefront'}
                      </span>
                      <span>{isBorrower ? 'You are Borrowing' : 'You are Lending'}</span>
                    </span>

                    {getStatusBadge(borrow.status)}
                  </div>

                  <span className="text-[11px] font-sans text-brand-muted">
                    Requested on {formatDate(borrow.requested_at ? borrow.requested_at.split('T')[0] : borrow.created_at.split('T')[0])}
                  </span>
                </div>

                {/* Main Content Grid */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-1">
                  <div className="flex items-start gap-4">
                    {/* Thumbnail Image */}
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-neutral-100 shrink-0 border border-brand-border">
                      <img
                        src={
                          listing?.photo_urls?.[0] ||
                          'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=300&q=80'
                        }
                        alt={listing?.title || 'Item'}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Item & Counterparty Details */}
                    <div className="space-y-1">
                      <Link
                        to={`/items/${borrow.listing_id}`}
                        className="font-heading font-bold text-base text-brand-dark hover:text-brand-teal transition-colors"
                      >
                        {listing?.title || 'Gear Listing'}
                      </Link>

                      <div className="flex items-center gap-2 text-xs font-sans text-brand-muted">
                        <span>{isBorrower ? 'From lender:' : 'Borrower:'}</span>
                        <strong className="text-brand-dark">{peerName}</strong>
                        {isPeerVerified && (
                          <span className="inline-flex items-center text-[10.5px] text-brand-teal font-semibold gap-0.5">
                            <span className="material-symbols-outlined text-xs">verified</span>
                            Verified
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-sans text-brand-muted pt-0.5">
                        <span className="flex items-center gap-1 text-brand-dark font-medium">
                          <span className="material-symbols-outlined text-sm text-brand-teal">calendar_month</span>
                          <span>
                            {formatDate(borrow.start_date)} – {formatDate(borrow.end_date)} ({duration} {duration === 1 ? 'day' : 'days'})
                          </span>
                        </span>
                        <span>&bull;</span>
                        <span className="font-heading font-bold text-brand-teal text-sm">
                          {formatRupees(borrow.total_price)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions / Buttons Column */}
                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-center w-full sm:w-auto justify-end">
                    {/* Lender Actions on 'requested' */}
                    {isLender && borrow.status === 'requested' && (
                      <>
                        <Button
                          variant="teal"
                          size="sm"
                          disabled={isPendingAction}
                          onClick={() => setHandoffNotesModal({ borrowId: borrow.id })}
                          className="font-bold flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">check</span>
                          <span>Approve</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isPendingAction}
                          onClick={() => handleDeclineClick(borrow.id)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                        >
                          Decline
                        </Button>
                      </>
                    )}

                    {/* Borrower Actions on 'requested' */}
                    {isBorrower && borrow.status === 'requested' && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isPendingAction}
                        onClick={() => handleCancelClick(borrow.id)}
                        className="text-neutral-600 hover:text-brand-dark"
                      >
                        Cancel Request
                      </Button>
                    )}

                    {/* Handover action on 'approved' -> transitions to 'active' */}
                    {borrow.status === 'approved' && (
                      <Button
                        variant="teal"
                        size="sm"
                        disabled={isPendingAction}
                        onClick={() => handleHandoverClick(borrow.id, role)}
                        className="font-bold flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                        title="Confirm that gear was handed over at the meetup point"
                      >
                        <span className="material-symbols-outlined text-sm">front_hand</span>
                        <span>Confirm Handover</span>
                      </Button>
                    )}

                    {/* Lender return action on 'active' -> transitions to 'returned' */}
                    {borrow.status === 'active' && isLender && (
                      <Button
                        variant="teal"
                        size="sm"
                        disabled={isPendingAction}
                        onClick={() => setReturnModal({ borrowId: borrow.id, itemTitle: listing?.title || 'Gear' })}
                        className="font-bold flex items-center gap-1 bg-brand-teal hover:bg-brand-teal/90 text-white"
                      >
                        <span className="material-symbols-outlined text-sm">assignment_turned_in</span>
                        <span>Confirm Return</span>
                      </Button>
                    )}

                    {/* Borrower status indicator on 'active' */}
                    {borrow.status === 'active' && isBorrower && (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-heading font-semibold">
                        <span className="material-symbols-outlined text-xs">handshake</span>
                        <span>In Possession</span>
                      </span>
                    )}

                    {/* Review action on 'returned' */}
                    {borrow.status === 'returned' && (
                      reviewedBorrowIds.has(borrow.id) ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-heading font-semibold">
                          <span className="material-symbols-outlined text-xs text-amber-500">star</span>
                          <span>Reviewed</span>
                        </span>
                      ) : (
                        <Button
                          variant="coral"
                          size="sm"
                          onClick={() => setReviewModal({
                            borrowId: borrow.id,
                            revieweeId: isBorrower ? borrow.lender_id : borrow.borrower_id,
                            revieweeName: peerName,
                            listingTitle: listing?.title || 'Gear Listing',
                            role: isBorrower ? 'borrower_to_lender' : 'lender_to_borrower',
                          })}
                          className="font-bold flex items-center gap-1 text-white shadow-xs"
                        >
                          <span className="material-symbols-outlined text-sm">rate_review</span>
                          <span>Leave Review</span>
                        </Button>
                      )
                    )}

                    {/* Chat with Counterparty */}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={chatStartingId === borrow.id}
                      onClick={() => handleChatWithPeer(borrow, role)}
                      className="text-xs font-bold flex items-center gap-1 border-brand-teal/40 text-brand-teal hover:bg-brand-teal-soft"
                      title={isBorrower ? 'Chat with Lender' : 'Chat with Borrower'}
                    >
                      <span className="material-symbols-outlined text-sm">chat</span>
                      <span>{chatStartingId === borrow.id ? 'Connecting...' : 'Chat'}</span>
                    </Button>

                    {/* View Listing / Link to Item */}
                    <Link to={`/items/${borrow.listing_id}`}>
                      <Button variant="outline" size="sm">
                        View Item
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Borrower Note Bubble (if provided) */}
                {borrow.borrower_note && (
                  <div className="p-3 bg-[#FAF8F5] rounded-xl border border-brand-border text-xs text-brand-dark flex items-start gap-2">
                    <span className="material-symbols-outlined text-sm text-brand-muted shrink-0 mt-0.5">chat</span>
                    <div className="space-y-0.5">
                      <span className="font-heading font-semibold text-[11px] text-brand-muted">Borrower Note:</span>
                      <p className="font-sans italic">"{borrow.borrower_note}"</p>
                    </div>
                  </div>
                )}

                {/* Return Inspection Notes (if present) */}
                {borrow.condition_return_notes && (
                  <div className="p-3 bg-neutral-50 rounded-xl border border-brand-border text-xs text-brand-dark flex items-start gap-2">
                    <span className="material-symbols-outlined text-sm text-emerald-600 shrink-0 mt-0.5">verified</span>
                    <div className="space-y-0.5">
                      <span className="font-heading font-semibold text-[11px] text-brand-muted">Lender Return Confirmation Note:</span>
                      <p className="font-sans italic">"{borrow.condition_return_notes}"</p>
                    </div>
                  </div>
                )}

                {/* Unlocked Exact Location Card for Approved Borrower */}
                {hasUnlockedLocation && (
                  <div className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-900 space-y-1.5 animate-in fade-in">
                    <div className="flex items-center gap-1.5 font-heading font-bold text-emerald-800">
                      <span className="material-symbols-outlined text-base">lock_open</span>
                      <span>Exact Pickup Address (Unlocked)</span>
                    </div>
                    <p className="font-sans font-medium text-black">
                      {enrichedBorrow.privateLocation?.exact_address}
                    </p>
                    {enrichedBorrow.privateLocation?.pickup_notes && (
                      <p className="text-[11.5px] text-emerald-800">
                        <strong>Lender Instructions:</strong> {enrichedBorrow.privateLocation.pickup_notes}
                      </p>
                    )}
                    {borrow.handoff_location_notes && (
                      <p className="text-[11.5px] text-emerald-800">
                        <strong>Handoff Note:</strong> {borrow.handoff_location_notes}
                      </p>
                    )}
                  </div>
                )}

                {/* Privacy Reminder for Borrower when still pending */}
                {isBorrower && borrow.status === 'requested' && (
                  <div className="text-[11px] text-brand-muted flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-xs text-brand-teal">lock</span>
                    <span>The lender's exact pickup address will be unlocked here as soon as they approve.</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Approve Modal with Optional Handoff Instructions */}
      {handoffNotesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-brand-border shadow-2xl space-y-4">
            <div className="flex items-start justify-between pb-2 border-b border-brand-border">
              <div>
                <Badge variant="teal" size="sm" className="mb-1">Lender Confirmation</Badge>
                <h3 className="font-heading font-extrabold text-lg text-brand-dark">
                  Approve Borrow Request
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHandoffNotesModal(null)}
                className="text-neutral-400 hover:text-brand-dark"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <p className="font-sans text-xs text-brand-muted leading-relaxed">
              By approving this request, you confirm the gear is available for the reserved dates. Your private pickup address will now be unlocked for this verified student.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="handoff-notes" className="block font-heading text-xs font-bold text-brand-dark">
                Meetup / Handoff Instructions <span className="text-brand-muted font-normal">(Optional)</span>
              </label>
              <textarea
                id="handoff-notes"
                rows={2}
                value={handoffNotesInput}
                onChange={(e) => setHandoffNotesInput(e.target.value)}
                placeholder="e.g. Meet me outside hostel block B reception at 4:30 PM."
                className="w-full text-xs font-sans p-3 rounded-xl border border-brand-border bg-[#FCFBF9] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-teal/40 resize-none"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setHandoffNotesModal(null)}
              >
                Cancel
              </Button>
              <Button
                variant="teal"
                size="sm"
                onClick={handleApproveConfirm}
                className="font-bold flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">check_circle</span>
                <span>Confirm Approval</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Return & Complete Modal */}
      {returnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-brand-border shadow-2xl space-y-4">
            <div className="flex items-start justify-between pb-2 border-b border-brand-border">
              <div>
                <Badge variant="teal" size="sm" className="mb-1">Transaction Completion</Badge>
                <h3 className="font-heading font-extrabold text-lg text-brand-dark">
                  Confirm Gear Returned
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReturnModal(null)}
                className="text-neutral-400 hover:text-brand-dark"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <p className="font-sans text-xs text-brand-muted leading-relaxed">
              Confirm that you have received your <strong className="text-brand-dark">{returnModal.itemTitle}</strong> back from the borrower. This completes the loan and marks your listing as available again.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="return-notes" className="block font-heading text-xs font-bold text-brand-dark">
                Return Inspection Note <span className="text-brand-muted font-normal">(Optional)</span>
              </label>
              <textarea
                id="return-notes"
                rows={2}
                value={returnNotesInput}
                onChange={(e) => setReturnNotesInput(e.target.value)}
                placeholder="e.g. Gear returned on time, in clean and pristine working condition."
                className="w-full text-xs font-sans p-3 rounded-xl border border-brand-border bg-[#FCFBF9] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-teal/40 resize-none"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReturnModal(null)}
              >
                Cancel
              </Button>
              <Button
                variant="teal"
                size="sm"
                onClick={handleReturnConfirm}
                className="font-bold flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">verified</span>
                <span>Complete Loan</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewModal && (
        <ReviewModal
          isOpen={Boolean(reviewModal)}
          onClose={() => setReviewModal(null)}
          borrowId={reviewModal.borrowId}
          revieweeId={reviewModal.revieweeId}
          revieweeName={reviewModal.revieweeName}
          listingTitle={reviewModal.listingTitle}
          role={reviewModal.role}
          onSuccess={() => {
            setReviewedBorrowIds((prev) => new Set([...prev, reviewModal.borrowId]))
            refetch()
          }}
        />
      )}
    </div>
  )
}
