import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import type { ItemCategory, ItemCondition } from '../types'
import { DEFAULT_CAMPUS_LOCATION } from '../lib/geo'

export interface ListingDraftData {
  // Step 1: Location & Radius
  location_name: string // Public neighborhood / campus area
  exact_address: string // Private exact address (never public)
  pickup_notes: string // Private pickup instructions (never public)
  latitude: number // Exact latitude chosen by lender
  longitude: number // Exact longitude chosen by lender
  max_radius_km: number

  // Step 2: Details & Media
  title: string
  category: ItemCategory
  condition: ItemCondition
  description: string
  included_accessories: string[]
  specs: Record<string, string>
  photoFiles: File[]
  photoPreviews: string[]

  // Step 3: Pricing & Deposit
  daily_price: number | ''
  replacement_value: number | ''
  security_deposit_amount: number

  // Step 4: Hand-off & Trust
  handoff_preference: 'door_lobby' | 'public_meetup' | 'hostel_gate' | 'custom_agreed'
  req_campus_verified: boolean
  req_borrower_note: boolean
  req_photo_condition: boolean
}

const INITIAL_DRAFT: ListingDraftData = {
  location_name: DEFAULT_CAMPUS_LOCATION.name,
  exact_address: '',
  pickup_notes: '',
  latitude: DEFAULT_CAMPUS_LOCATION.latitude,
  longitude: DEFAULT_CAMPUS_LOCATION.longitude,
  max_radius_km: 3,

  title: '',
  category: 'Electronics',
  condition: 'Like New',
  description: '',
  included_accessories: [],
  specs: {},
  photoFiles: [],
  photoPreviews: [],

  daily_price: '',
  replacement_value: '',
  security_deposit_amount: 0,

  handoff_preference: 'public_meetup',
  req_campus_verified: true,
  req_borrower_note: true,
  req_photo_condition: true,
}

interface ListingWizardContextType {
  draft: ListingDraftData
  updateDraft: (partial: Partial<ListingDraftData>) => void
  addPhotoFiles: (newFiles: File[]) => void
  removePhoto: (index: number) => void
  resetWizard: () => void
}

const ListingWizardContext = createContext<ListingWizardContextType | undefined>(undefined)

export const ListingWizardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [draft, setDraft] = useState<ListingDraftData>(() => {
    // Optionally recover draft from localStorage if available (excluding File objects)
    try {
      const saved = localStorage.getItem('handit_listing_draft')
      if (saved) {
        const parsed = JSON.parse(saved)
        return {
          ...INITIAL_DRAFT,
          ...parsed,
          photoFiles: [], // Files cannot be serialized to localStorage
          photoPreviews: [],
        }
      }
    } catch {
      // Ignore storage parse errors
    }
    return INITIAL_DRAFT
  })

  // Synchronize non-binary draft fields to localStorage for session safety
  useEffect(() => {
    try {
      const { photoFiles, photoPreviews, ...serializableDraft } = draft
      localStorage.setItem('handit_listing_draft', JSON.stringify(serializableDraft))
    } catch {
      // Ignore storage write errors
    }
  }, [draft])

  const updateDraft = useCallback((partial: Partial<ListingDraftData>) => {
    setDraft((prev) => ({ ...prev, ...partial }))
  }, [])

  const addPhotoFiles = useCallback((newFiles: File[]) => {
    setDraft((prev) => {
      // Max 5 photos total
      const availableSlots = 5 - prev.photoFiles.length
      if (availableSlots <= 0) return prev

      const filesToAdd = newFiles.slice(0, availableSlots)
      const newPreviews = filesToAdd.map((file) => URL.createObjectURL(file))

      return {
        ...prev,
        photoFiles: [...prev.photoFiles, ...filesToAdd],
        photoPreviews: [...prev.photoPreviews, ...newPreviews],
      }
    })
  }, [])

  const removePhoto = useCallback((index: number) => {
    setDraft((prev) => {
      // Revoke the object URL to prevent memory leaks
      const previewToRevoke = prev.photoPreviews[index]
      if (previewToRevoke && previewToRevoke.startsWith('blob:')) {
        URL.revokeObjectURL(previewToRevoke)
      }

      return {
        ...prev,
        photoFiles: prev.photoFiles.filter((_, i) => i !== index),
        photoPreviews: prev.photoPreviews.filter((_, i) => i !== index),
      }
    })
  }, [])

  const resetWizard = useCallback(() => {
    // Clean up all object URLs
    draft.photoPreviews.forEach((preview) => {
      if (preview && preview.startsWith('blob:')) {
        URL.revokeObjectURL(preview)
      }
    })
    try {
      localStorage.removeItem('handit_listing_draft')
    } catch {
      // Ignore
    }
    setDraft(INITIAL_DRAFT)
  }, [draft.photoPreviews])

  return (
    <ListingWizardContext.Provider
      value={{
        draft,
        updateDraft,
        addPhotoFiles,
        removePhoto,
        resetWizard,
      }}
    >
      {children}
    </ListingWizardContext.Provider>
  )
}

export const useListingWizard = (): ListingWizardContextType => {
  const context = useContext(ListingWizardContext)
  if (!context) {
    throw new Error('useListingWizard must be used within a ListingWizardProvider')
  }
  return context
}
