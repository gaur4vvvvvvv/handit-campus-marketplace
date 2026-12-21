import React from 'react'
import type { Review } from '../../types'

interface ReviewListProps {
  reviews: Review[]
  loading?: boolean
  emptyMessage?: string
}

export const ReviewList: React.FC<ReviewListProps> = ({
  reviews,
  loading = false,
  emptyMessage = 'No reviews yet. Completed loans will display verified peer ratings here.',
}) => {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="p-4 bg-neutral-50 rounded-2xl animate-pulse h-24" />
        ))}
      </div>
    )
  }

  if (reviews.length === 0) {
    return (
      <div className="p-6 bg-[#FAF8F5] rounded-2xl border border-brand-border text-center space-y-2">
        <div className="w-10 h-10 rounded-full bg-brand-teal-soft text-brand-teal flex items-center justify-center mx-auto">
          <span className="material-symbols-outlined text-xl">reviews</span>
        </div>
        <p className="font-heading font-semibold text-xs text-brand-dark">No Reviews Yet</p>
        <p className="font-sans text-[11.5px] text-brand-muted max-w-sm mx-auto leading-relaxed">
          {emptyMessage}
        </p>
      </div>
    )
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return ''
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  return (
    <div className="space-y-3">
      {reviews.map((rev) => {
        const reviewerName =
          rev.reviewer?.display_name ||
          rev.reviewer?.legal_name ||
          'Verified Student'

        const isVerified = rev.reviewer?.student_verification_status === 'verified'

        return (
          <div
            key={rev.id}
            className="p-4 bg-white rounded-2xl border border-brand-border shadow-xs space-y-2"
          >
            {/* Reviewer Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {rev.reviewer?.avatar_url ? (
                  <img
                    src={rev.reviewer.avatar_url}
                    alt={reviewerName}
                    className="w-8 h-8 rounded-full object-cover ring-1 ring-brand-teal-soft"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-brand-teal text-white font-heading font-bold text-xs flex items-center justify-center">
                    {reviewerName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-heading font-bold text-xs text-brand-dark">
                      {reviewerName}
                    </span>
                    {isVerified && (
                      <span className="inline-flex items-center text-[10px] text-brand-teal font-semibold gap-0.5">
                        <span className="material-symbols-outlined text-xs">verified</span>
                        Verified
                      </span>
                    )}
                  </div>
                  <span className="text-[10.5px] font-sans text-brand-muted">
                    {formatDate(rev.created_at)}
                  </span>
                </div>
              </div>

              {/* Star Rating Display */}
              <div className="flex items-center gap-0.5 text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => (
                  <span
                    key={s}
                    className="material-symbols-outlined text-sm"
                    style={{
                      fontVariationSettings: s <= rev.rating ? "'FILL' 1" : "'FILL' 0",
                    }}
                  >
                    star
                  </span>
                ))}
                <span className="font-heading font-bold text-xs text-brand-dark ml-1">
                  {rev.rating}.0
                </span>
              </div>
            </div>

            {/* Review Comment */}
            <p className="font-sans text-xs text-brand-dark leading-relaxed pl-1">
              "{rev.comment}"
            </p>

            {/* Role Badge */}
            {rev.role && (
              <div className="pt-0.5">
                <span className="inline-block px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-brand-border text-[10px] font-heading font-medium text-brand-muted">
                  {rev.role === 'borrower_to_lender' ? 'Borrower Review' : 'Lender Review'}
                </span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
