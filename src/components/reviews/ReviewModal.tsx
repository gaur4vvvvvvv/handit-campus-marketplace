import React, { useState } from 'react'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { createReview } from '../../services/reviewService'

interface ReviewModalProps {
  isOpen: boolean
  onClose: () => void
  borrowId: string
  revieweeId: string
  revieweeName: string
  listingTitle: string
  role: 'borrower_to_lender' | 'lender_to_borrower'
  onSuccess?: () => void
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair Experience',
  3: 'Good Peer Loan',
  4: 'Great Community Member',
  5: 'Outstanding Student Peer',
}

export const ReviewModal: React.FC<ReviewModalProps> = ({
  isOpen,
  onClose,
  borrowId,
  revieweeId,
  revieweeName,
  listingTitle,
  role,
  onSuccess,
}) => {
  const [rating, setRating] = useState<number>(5)
  const [hoverRating, setHoverRating] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  if (!isOpen) return null

  const activeRating = hoverRating || rating

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (comment.trim().length < 10) {
      setError('Please provide at least 10 characters describing your experience.')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      await createReview({
        borrowId,
        revieweeId,
        rating,
        comment: comment.trim(),
        role,
      })

      setIsSuccess(true)
      if (onSuccess) onSuccess()
    } catch (err) {
      console.error('[ReviewModal] Submission error:', err)
      setError((err as Error).message || 'Failed to submit review.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-brand-border shadow-2xl relative overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-modal-title"
      >
        {isSuccess ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <span className="material-symbols-outlined text-3xl">verified</span>
            </div>
            <h3 className="font-heading font-extrabold text-xl text-brand-dark" id="review-modal-title">
              Review Submitted!
            </h3>
            <p className="font-sans text-xs text-brand-muted max-w-sm mx-auto leading-relaxed">
              Thank you for contributing to campus trust! Your honest feedback for <strong className="text-brand-dark">{revieweeName}</strong> has been permanently recorded on their Handit profile.
            </p>
            <div className="pt-2">
              <Button
                variant="teal"
                size="md"
                onClick={onClose}
                className="font-bold w-full"
              >
                Close &amp; Return to Activity
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-brand-border">
              <div>
                <Badge variant="teal" size="sm" className="mb-1">
                  Verified Loan Review
                </Badge>
                <h3 className="font-heading font-extrabold text-lg text-brand-dark" id="review-modal-title">
                  Rate your loan with {revieweeName}
                </h3>
                <p className="font-sans text-[11px] text-brand-muted mt-0.5">
                  Item: <span className="font-medium text-brand-dark">{listingTitle}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="text-neutral-400 hover:text-brand-dark transition-colors p-1"
                aria-label="Close review dialog"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            {/* Interactive Star Rating */}
            <div className="py-2 text-center space-y-2 bg-[#FAF8F5] rounded-2xl p-4 border border-brand-border">
              <span className="font-heading text-xs font-bold text-brand-dark block">
                How would you rate your peer experience?
              </span>
              <div className="flex items-center justify-center gap-1.5 py-1">
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setRating(starVal)}
                    onMouseEnter={() => setHoverRating(starVal)}
                    onMouseLeave={() => setHoverRating(null)}
                    className="p-1 text-2xl transition-transform hover:scale-125 focus:outline-hidden"
                    aria-label={`${starVal} star`}
                  >
                    <span
                      className={`material-symbols-outlined text-3xl transition-colors ${
                        starVal <= activeRating
                          ? 'text-amber-400 font-variation-fill'
                          : 'text-neutral-300'
                      }`}
                      style={{
                        fontVariationSettings: starVal <= activeRating ? "'FILL' 1" : "'FILL' 0",
                      }}
                    >
                      star
                    </span>
                  </button>
                ))}
              </div>
              <span className="text-xs font-heading font-semibold text-brand-teal block">
                {RATING_LABELS[activeRating] || 'Select a rating'}
              </span>
            </div>

            {/* Review Comment Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="review-comment" className="block font-heading text-xs font-bold text-brand-dark">
                  Your Review Feedback <span className="text-red-500">*</span>
                </label>
                <span className={`text-[10px] font-sans ${comment.trim().length >= 10 ? 'text-brand-muted' : 'text-amber-600 font-medium'}`}>
                  {comment.trim().length} / 1000 (min 10)
                </span>
              </div>
              <textarea
                id="review-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  role === 'borrower_to_lender'
                    ? `e.g. ${revieweeName} was super punctual, gear was in great shape, and handoff was very smooth outside hostel B!`
                    : `e.g. ${revieweeName} returned the equipment on time and in immaculate condition. Highly recommended student borrower!`
                }
                maxLength={1000}
                className="w-full text-xs font-sans p-3 rounded-xl border border-brand-border bg-[#FCFBF9] focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-teal/40 transition-all resize-none"
                disabled={submitting}
              />
            </div>

            {/* Trust Assurance Notice */}
            <div className="p-3 bg-brand-cream/80 rounded-xl border border-brand-border text-[11px] text-brand-dark flex items-start gap-2">
              <span className="material-symbols-outlined text-sm text-brand-teal shrink-0 mt-0.5">shield</span>
              <p className="leading-relaxed text-brand-muted">
                <strong>Authentic Community:</strong> Reviews can only be left by peers who completed a genuine borrow transaction. Ratings cannot be altered after submission.
              </p>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <span className="material-symbols-outlined text-sm shrink-0 mt-0.5">error</span>
                <span>{error}</span>
              </div>
            )}

            {/* Form Actions */}
            <div className="pt-2 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="teal"
                size="sm"
                disabled={submitting || comment.trim().length < 10}
                className="font-bold flex items-center gap-1.5"
              >
                {submitting ? (
                  <>
                    <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-sm">rate_review</span>
                    <span>Submit Review</span>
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
