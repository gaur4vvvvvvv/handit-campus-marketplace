import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { formatRupees } from '../../lib/utils'
import { createBorrowRequest } from '../../services/borrowService'
import type { Listing } from '../../types'

interface BorrowRequestModalProps {
  isOpen: boolean
  onClose: () => void
  listing: Listing
  startDate: string
  endDate: string
  durationDays: number
  totalPrice: number
  onSuccess?: () => void
}

export const BorrowRequestModal: React.FC<BorrowRequestModalProps> = ({
  isOpen,
  onClose,
  listing,
  startDate,
  endDate,
  durationDays,
  totalPrice,
  onSuccess,
}) => {
  const navigate = useNavigate()
  const [borrowerNote, setBorrowerNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  if (!isOpen) return null

  const ownerName =
    listing.owner?.display_name ||
    listing.owner?.legal_name ||
    'Student Peer'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await createBorrowRequest({
        listingId: listing.id,
        lenderId: listing.owner_id,
        startDate,
        endDate,
        dailyPrice: listing.daily_price,
        borrowerNote,
      })

      setIsSuccess(true)
      if (onSuccess) onSuccess()
    } catch (err) {
      console.error('[BorrowRequestModal] Submission failed:', err)
      setError((err as Error).message || 'Failed to submit borrow request.')
    } finally {
      setSubmitting(false)
    }
  }

  // Format dates for friendly display
  const formatDateFriendly = (dStr: string) => {
    if (!dStr) return ''
    const d = new Date(dStr + 'T00:00:00')
    return d.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-brand-border shadow-2xl relative overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="borrow-modal-title"
      >
        {isSuccess ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <span className="material-symbols-outlined text-3xl">check_circle</span>
            </div>

            <h3 className="font-heading font-extrabold text-2xl text-brand-dark" id="borrow-modal-title">
              Request Sent to {ownerName}!
            </h3>

            <p className="font-sans text-xs sm:text-sm text-brand-muted max-w-md mx-auto leading-relaxed">
              Your request for <strong className="text-brand-dark">{listing.title}</strong> has been submitted.
              Once {ownerName} approves, you will instantly unlock the exact pickup address and meetup instructions.
            </p>

            <div className="p-4 bg-brand-cream/60 rounded-2xl border border-brand-border text-xs text-brand-dark space-y-1.5 text-left max-w-sm mx-auto">
              <div className="flex justify-between">
                <span className="text-brand-muted">Reserved Dates:</span>
                <span className="font-semibold">{formatDateFriendly(startDate)} – {formatDateFriendly(endDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Total Amount:</span>
                <span className="font-bold text-brand-teal">{formatRupees(totalPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-brand-muted">Status:</span>
                <Badge variant="coral" size="sm">Pending Approval</Badge>
              </div>
            </div>

            <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                variant="teal"
                size="md"
                onClick={() => {
                  onClose()
                  navigate('/activity')
                }}
                className="font-bold"
              >
                Track in Activity Hub →
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={onClose}
              >
                Keep Browsing
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-brand-border">
              <div>
                <Badge variant="teal" size="sm" className="mb-1">
                  Peer-to-Peer Loan
                </Badge>
                <h3 className="font-heading font-extrabold text-xl text-brand-dark" id="borrow-modal-title">
                  Confirm Borrow Request
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="text-neutral-400 hover:text-brand-dark transition-colors p-1"
                aria-label="Close dialog"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            {/* Item Snapshot */}
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#FAF8F5] border border-brand-border">
              <img
                src={listing.photo_urls?.[0] || 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=400&q=80'}
                alt={listing.title}
                className="w-14 h-14 rounded-xl object-cover shrink-0 border border-brand-border"
              />
              <div className="min-w-0 flex-1">
                <h4 className="font-heading font-bold text-sm text-brand-dark truncate">
                  {listing.title}
                </h4>
                <p className="font-sans text-xs text-brand-muted mt-0.5 truncate">
                  Lender: <strong className="text-brand-dark">{ownerName}</strong> &bull; {listing.location_name.split(',')[0]}
                </p>
                <p className="font-heading text-xs font-semibold text-brand-teal mt-0.5">
                  {formatRupees(listing.daily_price)} / day
                </p>
              </div>
            </div>

            {/* Booking & Pricing Summary */}
            <div className="p-4 rounded-2xl bg-white border border-brand-border space-y-2.5 text-xs font-sans">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                <span className="text-brand-muted">Borrow Period:</span>
                <span className="font-heading font-semibold text-brand-dark">
                  {formatDateFriendly(startDate)} – {formatDateFriendly(endDate)} ({durationDays} {durationDays === 1 ? 'day' : 'days'})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-brand-muted">Daily Rate ({formatRupees(listing.daily_price)} × {durationDays} days):</span>
                <span className="font-medium text-brand-dark">{formatRupees(totalPrice)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-brand-muted">Campus Platform Fee:</span>
                <span className="font-medium text-emerald-600">₹0 (Free)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-brand-muted">Security Deposit:</span>
                <span className="font-medium text-emerald-600">₹0 (Student Trust Shield)</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-neutral-100 font-heading font-extrabold text-sm text-brand-dark">
                <span>Total Amount:</span>
                <span className="text-brand-teal text-base">{formatRupees(totalPrice)}</span>
              </div>
            </div>

            {/* Optional Borrower Note */}
            <div className="space-y-1.5">
              <label htmlFor="borrower-note" className="block font-heading text-xs font-bold text-brand-dark">
                Note for {ownerName} <span className="text-brand-muted font-normal">(Optional)</span>
              </label>
              <textarea
                id="borrower-note"
                rows={3}
                value={borrowerNote}
                onChange={(e) => setBorrowerNote(e.target.value)}
                placeholder={`Hi ${ownerName}, I would love to borrow your ${listing.title} for a class project. I can meet on campus during the afternoon.`}
                className="w-full text-xs font-sans p-3 rounded-xl border border-brand-border bg-[#FCFBF9] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-teal/40 transition-all resize-none"
                disabled={submitting}
              />
            </div>

            {/* Privacy Assurance Notice */}
            <div className="p-3 bg-brand-teal-soft/50 rounded-xl border border-teal-200/60 text-[11px] text-brand-dark flex items-start gap-2">
              <span className="material-symbols-outlined text-sm text-brand-teal shrink-0 mt-0.5">lock</span>
              <p className="leading-relaxed">
                <strong>Privacy Protected:</strong> The lender's exact pickup address will be unlocked in your Handit account as soon as they approve your request.
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <span className="material-symbols-outlined text-sm shrink-0 mt-0.5">error</span>
                <span>{error}</span>
              </div>
            )}

            {/* Form Actions */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="coral"
                size="md"
                disabled={submitting || durationDays < 1}
                className="font-bold flex items-center gap-1.5 shadow-md"
              >
                {submitting ? (
                  <>
                    <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                    <span>Submitting Request...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">send</span>
                    <span>Send Borrow Request</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
