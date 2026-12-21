import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { WizardStepper } from '../../components/listing-wizard/WizardStepper'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useListingWizard } from '../../context/ListingWizardContext'

export const CreateListingStep3: React.FC = () => {
  const navigate = useNavigate()
  const { draft, updateDraft } = useListingWizard()
  const [error, setError] = useState<string | null>(null)

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault()
    if (draft.daily_price === '' || Number(draft.daily_price) <= 0) {
      setError('Please set a valid daily rate greater than ₹0.')
      return
    }
    navigate('/listings/new/step-4')
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <WizardStepper currentStep={3} />

      <form
        onSubmit={handleNext}
        className="bg-white rounded-2xl p-6 sm:p-8 border border-brand-border shadow-subtle max-w-3xl mx-auto space-y-6"
      >
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-dark">Pricing &amp; Lending Terms</h1>
          <p className="font-sans text-xs sm:text-sm text-brand-muted mt-1">
            Set a fair daily rate for student peers. Handit keeps peer sharing accessible and honest.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Daily Rental Rate (₹ / day)"
            type="number"
            min={1}
            max={50000}
            required
            placeholder="e.g. 500"
            value={draft.daily_price}
            onChange={(e) => updateDraft({ daily_price: e.target.value === '' ? '' : Number(e.target.value) })}
            leftIcon={<span className="font-heading font-bold text-brand-dark">₹</span>}
          />

          <Input
            label="Item Replacement Value (₹) — Optional"
            type="number"
            min={0}
            placeholder="e.g. 25000"
            value={draft.replacement_value}
            onChange={(e) =>
              updateDraft({ replacement_value: e.target.value === '' ? '' : Number(e.target.value) })
            }
            leftIcon={<span className="font-heading font-bold text-brand-dark">₹</span>}
          />
        </div>

        {/* Deposit & Escrow Note */}
        <div className="p-4 bg-brand-teal-soft rounded-xl border border-brand-teal/20 text-xs text-brand-teal space-y-1">
          <p className="font-heading font-bold flex items-center gap-1.5">
            <span className="material-symbols-outlined text-base">verified_user</span>
            Student Trust &amp; Zero Friction
          </p>
          <p className="text-brand-muted text-[11.5px] leading-relaxed">
            Borrowers must be campus-verified before borrowing items. Daily rates are paid directly peer-to-peer upon handoff. Future automated payment and deposit options can be toggled without changing your listing rate.
          </p>
        </div>

        <div className="pt-6 border-t border-brand-border flex items-center justify-between">
          <Link to="/listings/new/step-2" className="text-xs font-heading text-brand-muted hover:text-brand-dark">
            ← Back to Step 2
          </Link>
          <Button type="submit" variant="teal" size="md">
            Next: Review &amp; Publish →
          </Button>
        </div>
      </form>
    </div>
  )
}
