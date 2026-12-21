import React, { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { WizardStepper } from '../../components/listing-wizard/WizardStepper'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useListingWizard } from '../../context/ListingWizardContext'
import type { ItemCategory, ItemCondition } from '../../types'
import { validateImageFile } from '../../lib/storage'

const CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Books',
  'Formal Wear',
  'Sports',
  'Tools',
  'Instruments',
  'Art',
  'Other',
]

const CONDITIONS: ItemCondition[] = ['Like New', 'Excellent', 'Good', 'Fair']

export const CreateListingStep2: React.FC = () => {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { draft, updateDraft, addPhotoFiles, removePhoto } = useListingWizard()

  const [accessoryInput, setAccessoryInput] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return

    const selectedFiles = Array.from(e.target.files)
    const validFiles: File[] = []
    let errorMsg: string | null = null

    for (const file of selectedFiles) {
      const result = validateImageFile(file)
      if (!result.valid) {
        errorMsg = result.error || 'Invalid file selected'
      } else {
        validFiles.push(file)
      }
    }

    if (errorMsg) {
      setError(errorMsg)
    } else {
      setError(null)
    }

    if (validFiles.length > 0) {
      addPhotoFiles(validFiles)
    }

    // Reset input so user can pick again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleAddAccessory = () => {
    const trimmed = accessoryInput.trim()
    if (!trimmed) return
    if (!draft.included_accessories.includes(trimmed)) {
      updateDraft({
        included_accessories: [...draft.included_accessories, trimmed],
      })
    }
    setAccessoryInput('')
  }

  const handleRemoveAccessory = (acc: string) => {
    updateDraft({
      included_accessories: draft.included_accessories.filter((a) => a !== acc),
    })
  }

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.title.trim()) {
      setError('Please provide a listing title.')
      return
    }
    if (!draft.description.trim()) {
      setError('Please provide a short description for your item.')
      return
    }
    navigate('/listings/new/step-3')
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <WizardStepper currentStep={2} />

      <form
        onSubmit={handleNext}
        className="bg-white rounded-2xl p-6 sm:p-8 border border-brand-border shadow-subtle max-w-3xl mx-auto space-y-6"
      >
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-dark">Item Details &amp; Photos</h1>
          <p className="font-sans text-xs sm:text-sm text-brand-muted mt-1">
            Describe your item accurately and add clear photos so campus peers can borrow with confidence.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Listing Title */}
        <Input
          label="Listing Title"
          placeholder="e.g. Sony Alpha 7 IV Camera or DeWalt Cordless Drill"
          value={draft.title}
          onChange={(e) => updateDraft({ title: e.target.value })}
          required
        />

        {/* Category & Condition */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-heading font-semibold text-brand-dark mb-1.5">
              Category
            </label>
            <select
              value={draft.category}
              onChange={(e) => updateDraft({ category: e.target.value as ItemCategory })}
              className="w-full bg-[#FAF8F5] border border-brand-border rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-sans text-brand-dark outline-none focus:border-brand-teal focus:bg-white transition-all"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-heading font-semibold text-brand-dark mb-1.5">
              Item Condition
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CONDITIONS.map((cond) => {
                const isSelected = draft.condition === cond
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => updateDraft({ condition: cond })}
                    className={`py-2 px-2 rounded-xl border text-[11px] font-heading font-semibold transition-all ${
                      isSelected
                        ? 'bg-brand-teal-soft border-brand-teal text-brand-teal shadow-xs'
                        : 'bg-[#FAF8F5] border-brand-border text-brand-muted hover:text-brand-dark'
                    }`}
                  >
                    {cond}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-heading font-semibold text-brand-dark mb-1.5">
            Item Description
          </label>
          <textarea
            rows={3}
            value={draft.description}
            onChange={(e) => updateDraft({ description: e.target.value })}
            placeholder="Mention key details, working condition, accessories included, and any usage tips for students..."
            className="w-full bg-[#FAF8F5] border border-brand-border rounded-xl p-3.5 text-xs sm:text-sm font-sans text-brand-dark outline-none focus:border-brand-teal focus:bg-white transition-all resize-none"
            required
          />
        </div>

        {/* Photos (up to 5) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-heading font-semibold text-brand-dark">
              Photos ({draft.photoPreviews.length}/5)
            </label>
            <span className="text-[11px] font-sans text-brand-muted">Max 5 MB each &bull; PNG, JPG, WebP</span>
          </div>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Upload Dropzone */}
          {draft.photoPreviews.length < 5 && (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#D5D0CB] hover:border-brand-teal bg-[#FAF8F5] rounded-2xl p-6 text-center transition-colors cursor-pointer mb-3"
            >
              <div className="w-10 h-10 rounded-full bg-brand-teal-soft text-brand-teal mx-auto flex items-center justify-center mb-2">
                <span className="material-symbols-outlined text-xl">add_a_photo</span>
              </div>
              <p className="font-heading font-bold text-xs text-brand-dark">
                Click to browse or drop photos
              </p>
              <p className="text-[11px] font-sans text-brand-muted mt-0.5">
                Clear real-life photos help items get requested 3x faster
              </p>
            </div>
          )}

          {/* Thumbnail Preview Grid */}
          {draft.photoPreviews.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
              {draft.photoPreviews.map((previewUrl, idx) => (
                <div
                  key={idx}
                  className="relative aspect-square rounded-xl overflow-hidden border border-brand-border bg-neutral-100 group shadow-xs"
                >
                  <img src={previewUrl} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(idx)}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-sm"
                    title="Remove photo"
                  >
                    <span className="material-symbols-outlined text-sm font-bold">close</span>
                  </button>
                  {idx === 0 && (
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-heading font-bold bg-white/90 text-brand-teal">
                      Cover
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Included Accessories Tags */}
        <div>
          <label className="block text-xs font-heading font-semibold text-brand-dark mb-1.5">
            Included Accessories (Optional)
          </label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={accessoryInput}
              onChange={(e) => setAccessoryInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleAddAccessory()
                }
              }}
              placeholder="e.g. 64GB SD Card, Battery Charger, Carrying Case"
              className="flex-1 bg-[#FAF8F5] border border-brand-border rounded-xl px-3.5 py-2 text-xs font-sans text-brand-dark outline-none focus:border-brand-teal focus:bg-white"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddAccessory}
              className="text-xs"
            >
              Add
            </Button>
          </div>

          {draft.included_accessories.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {draft.included_accessories.map((acc) => (
                <span
                  key={acc}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-cream border border-brand-border text-xs text-brand-dark"
                >
                  <span>{acc}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAccessory(acc)}
                    className="text-brand-muted hover:text-red-500"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="pt-6 border-t border-brand-border flex items-center justify-between">
          <Link to="/listings/new/step-1" className="text-xs font-heading text-brand-muted hover:text-brand-dark">
            ← Back to Step 1
          </Link>
          <Button type="submit" variant="teal" size="md">
            Next: Pricing &amp; Deposit →
          </Button>
        </div>
      </form>
    </div>
  )
}
