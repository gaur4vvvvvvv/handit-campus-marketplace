import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { WizardStepper } from '../../components/listing-wizard/WizardStepper'
import { Button } from '../../components/ui/Button'
import { LocationMap } from '../../components/map/LocationMap'
import { useListingWizard } from '../../context/ListingWizardContext'
import {
  RADIUS_OPTIONS,
  CAMPUS_PRESETS,
  type RadiusValue,
  getCurrentPositionSafe,
  reverseGeocode,
  type Coordinates,
} from '../../lib/geo'

export const CreateListingStep1: React.FC = () => {
  const navigate = useNavigate()
  const { draft, updateDraft } = useListingWizard()
  const [geoLocating, setGeoLocating] = useState(false)
  const [userGpsLocation, setUserGpsLocation] = useState<Coordinates | null>(null)
  const [reverseGeocoding, setReverseGeocoding] = useState(false)
  const [geoFeedback, setGeoFeedback] = useState<{
    type: 'success' | 'warning' | 'error' | 'info'
    message: string
    code?: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Deliberate Browser Geolocation trigger
  const handleUseCurrentLocation = async () => {
    setGeoLocating(true)
    setError(null)
    setGeoFeedback(null)

    try {
      const result = await getCurrentPositionSafe({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      })

      if (result.success) {
        setUserGpsLocation(result.coords)
        updateDraft({
          latitude: result.coords.latitude,
          longitude: result.coords.longitude,
        })

        // Reverse geocode to find real neighborhood/locality name
        setReverseGeocoding(true)
        const detectedName = await reverseGeocode(result.coords.latitude, result.coords.longitude)
        setReverseGeocoding(false)

        if (detectedName) {
          updateDraft({ location_name: detectedName })
          setGeoFeedback({
            type: 'success',
            message: `Current GPS detected: ${detectedName}`,
          })
        } else {
          updateDraft({
            location_name: draft.location_name || 'My Current Location',
          })
          setGeoFeedback({
            type: 'success',
            message: `Current GPS coordinates detected (${result.coords.latitude.toFixed(4)}, ${result.coords.longitude.toFixed(4)})`,
          })
        }
      } else {
        setGeoFeedback({
          type: 'warning',
          code: result.code,
          message: result.message,
        })
      }
    } catch (err) {
      console.error('[CreateListingStep1] Geolocation exception:', err)
      setGeoFeedback({
        type: 'error',
        message: 'Unexpected error detecting position. Please select manually on the map.',
      })
    } finally {
      setGeoLocating(false)
    }
  }

  // Handle direct map click/tap to reposition pickup pin
  const handleMapLocationChange = async (lat: number, lng: number) => {
    updateDraft({
      latitude: Number(lat.toFixed(5)),
      longitude: Number(lng.toFixed(5)),
    })

    setReverseGeocoding(true)
    const placeName = await reverseGeocode(lat, lng)
    setReverseGeocoding(false)

    if (placeName) {
      updateDraft({ location_name: placeName })
      setGeoFeedback({
        type: 'info',
        message: `Pickup pin set to ${placeName}`,
      })
    } else {
      setGeoFeedback({
        type: 'info',
        message: `Pickup pin updated (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      })
    }
  }

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.location_name.trim()) {
      setError('Please provide a pickup neighborhood or campus landmark.')
      return
    }
    navigate('/listings/new/step-2')
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      <WizardStepper currentStep={1} />

      <form onSubmit={handleNext} className="mt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Form Controls */}
          <div className="lg:col-span-6 flex flex-col space-y-6">
            <div className="bg-white rounded-2xl p-6 sm:p-8 border border-brand-border shadow-subtle space-y-6">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-heading text-xs font-semibold bg-brand-teal-soft text-brand-teal border border-teal-200">
                  <span className="material-symbols-outlined text-sm">fmd_good</span>
                  <span>Neighborhood Sharing Zone</span>
                  <span className="text-[10px] text-brand-coral">✦</span>
                </div>
                <h1 className="font-heading text-2xl sm:text-3xl font-bold text-brand-dark tracking-tight">
                  Where will borrowers pick up this item?
                </h1>
                <p className="font-sans text-xs sm:text-sm text-brand-muted leading-relaxed">
                  Choose a convenient pickup location. We keep your exact address private and only share a general ~350m neighborhood radius until a booking is confirmed.
                </p>
              </div>

              {/* Validation Error Banner */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">error</span>
                  <span>{error}</span>
                </div>
              )}

              {/* Geolocation Feedback / Permission UX Banner */}
              {geoFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                    geoFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : geoFeedback.type === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : geoFeedback.type === 'error'
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-blue-50 border-blue-200 text-blue-800'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-base shrink-0 mt-0.5">
                      {geoFeedback.type === 'success'
                        ? 'check_circle'
                        : geoFeedback.type === 'warning'
                        ? 'warning'
                        : geoFeedback.type === 'error'
                        ? 'error'
                        : 'info'}
                    </span>
                    <div className="space-y-0.5">
                      <p className="font-heading font-semibold leading-snug">{geoFeedback.message}</p>
                      {geoFeedback.code === 'denied' && (
                        <p className="font-sans text-[11px] opacity-80">
                          Tip: To enable automatic GPS, click the lock/settings icon in your browser URL bar and allow Location.
                        </p>
                      )}
                    </div>
                  </div>

                  {geoFeedback.code === 'timeout' && (
                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      className="px-2.5 py-1 rounded bg-amber-200 hover:bg-amber-300 font-heading font-bold text-[11px] text-amber-900 shrink-0"
                    >
                      Retry GPS
                    </button>
                  )}
                </div>
              )}

              {/* Pickup Address or Landmark input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-heading font-semibold text-brand-dark">
                    Pickup Address or Landmark
                  </label>
                  <span className="text-[11px] font-sans text-brand-muted">
                    {reverseGeocoding ? (
                      <span className="text-brand-teal flex items-center gap-1 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-teal animate-ping" />
                        Detecting neighborhood...
                      </span>
                    ) : (
                      'Visible upon approval only'
                    )}
                  </span>
                </div>

                <div className="relative flex items-center">
                  <span className="material-symbols-outlined absolute left-3 text-lg text-brand-muted pointer-events-none">
                    search
                  </span>
                  <input
                    type="text"
                    required
                    value={draft.location_name}
                    onChange={(e) => updateDraft({ location_name: e.target.value })}
                    placeholder="Search street address, campus gate, or transit stop"
                    className="w-full h-11 pl-10 pr-9 rounded-xl border border-brand-border bg-white font-sans text-sm text-brand-dark shadow-xs focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition-all"
                  />
                  {draft.location_name && (
                    <button
                      type="button"
                      onClick={() => updateDraft({ location_name: '' })}
                      className="absolute right-3 text-brand-muted hover:text-brand-dark"
                    >
                      <span className="material-symbols-outlined text-base">close</span>
                    </button>
                  )}
                </div>

                {/* Campus Presets & Deliberate GPS Button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-brand-muted">
                    <span className="font-semibold text-[11px] uppercase tracking-wider text-brand-dark">
                      Campus Shortcuts:
                    </span>
                    {CAMPUS_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setGeoFeedback(null)
                          updateDraft({
                            location_name: preset.name,
                            latitude: preset.latitude,
                            longitude: preset.longitude,
                          })
                        }}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-heading transition-colors ${
                          draft.location_name === preset.name
                            ? 'bg-brand-teal-soft border-brand-teal text-brand-teal font-bold'
                            : 'bg-[#FAF8F5] border-brand-border hover:border-brand-teal text-brand-dark'
                        }`}
                      >
                        {preset.name.split('/')[0].trim()}
                      </button>
                    ))}
                  </div>

                  {/* Primary GPS Geolocation Button */}
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={geoLocating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-teal-soft hover:bg-teal-100 text-brand-teal font-heading text-xs font-bold border border-teal-200 transition-all shrink-0 disabled:opacity-50"
                  >
                    <span className={`material-symbols-outlined text-base ${geoLocating ? 'animate-spin' : ''}`}>
                      {geoLocating ? 'progress_activity' : 'my_location'}
                    </span>
                    <span>{geoLocating ? 'Locating...' : 'Use My Current Location'}</span>
                  </button>
                </div>
              </div>

              {/* Selected Location Summary Card */}
              <div className="p-3.5 rounded-xl border border-brand-border bg-[#FAFBFB] flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-brand-teal-soft text-brand-teal shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-base">check_circle</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-heading font-bold text-sm text-brand-dark">
                        {draft.location_name || 'Pickup Hub'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-teal-soft text-brand-teal">
                        Selected Spot
                      </span>
                    </div>
                    <p className="font-sans text-xs text-brand-muted mt-0.5">
                      Coordinates: {draft.latitude.toFixed(4)}, {draft.longitude.toFixed(4)} &bull; Tap anywhere on the map to adjust
                    </p>
                  </div>
                </div>
              </div>

              {/* Optional Private Pickup Address / Door Instructions */}
              <div className="p-3.5 rounded-xl border border-dashed border-teal-300 bg-brand-teal-soft/40 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-heading font-semibold text-brand-dark flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-brand-teal">lock</span>
                    <span>Private Pickup Address / Door Instructions (Optional)</span>
                  </label>
                  <span className="text-[10.5px] font-sans font-semibold text-brand-teal">
                    Hidden from public
                  </span>
                </div>
                <input
                  type="text"
                  value={draft.exact_address}
                  onChange={(e) => updateDraft({ exact_address: e.target.value })}
                  placeholder="e.g. Block B, Room 402 or Main Hostel Gate (Only shared after you approve a borrow)"
                  className="w-full h-10 px-3 rounded-lg border border-brand-border bg-white font-sans text-xs text-brand-dark placeholder:text-brand-muted shadow-2xs focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition-all"
                />
                <p className="font-sans text-[11px] text-brand-muted">
                  This exact detail is stored in private location records and will never appear on the public marketplace.
                </p>
              </div>

              {/* Maximum Borrow Radius */}
              <div>
                <label className="block text-xs font-heading font-semibold text-brand-dark mb-2">
                  Neighborhood Visibility &amp; Radius
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {RADIUS_OPTIONS.map((rad) => {
                    const isSelected = draft.max_radius_km === rad.value
                    return (
                      <button
                        key={rad.value}
                        type="button"
                        onClick={() => updateDraft({ max_radius_km: rad.value as RadiusValue })}
                        className={`py-2 px-2 rounded-xl border text-xs font-heading font-semibold transition-all ${
                          isSelected
                            ? 'bg-brand-teal-soft border-brand-teal text-brand-teal shadow-xs'
                            : 'bg-[#FAF8F5] border-brand-border text-brand-muted hover:text-brand-dark'
                        }`}
                      >
                        {rad.label}
                      </button>
                    )
                  })}
                </div>
                <p className="font-sans text-[11px] text-brand-muted mt-2">
                  Students outside this radius will not see this item in their primary nearby recommendations.
                </p>
              </div>

              {/* Privacy Protected Guarantee Banner */}
              <div className="p-4 rounded-2xl bg-brand-teal-soft border border-teal-200 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-brand-teal text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                  <span className="material-symbols-outlined text-lg">shield</span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-heading font-bold text-xs text-brand-dark">
                      Privacy Protected Guarantee
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-teal text-white">
                      Safe Lending
                    </span>
                  </div>
                  <p className="font-sans text-xs text-slate-700 leading-relaxed">
                    We never publicize your precise house or apartment number. Borrowers only receive the specific door or lockbox instructions once you approve their identity and booking schedule.
                  </p>
                </div>
              </div>

              {/* Hand-off Preference */}
              <div className="space-y-2">
                <label className="block text-xs font-heading font-semibold text-brand-dark">
                  Hand-off Preference
                </label>
                <div className="space-y-2">
                  <label
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      draft.handoff_preference === 'door_lobby'
                        ? 'border-brand-teal bg-white shadow-xs'
                        : 'border-brand-border bg-white hover:bg-brand-cream'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="handoff_preference"
                        checked={draft.handoff_preference === 'door_lobby'}
                        onChange={() => updateDraft({ handoff_preference: 'door_lobby' })}
                        className="text-brand-teal focus:ring-brand-teal"
                      />
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-lg text-brand-teal">
                          door_front
                        </span>
                        <span className="text-xs font-medium text-brand-dark">
                          Meet at my door / building lobby
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-coral-soft text-brand-coral">
                      Recommended
                    </span>
                  </label>

                  <label
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      draft.handoff_preference === 'public_meetup'
                        ? 'border-brand-teal bg-white shadow-xs'
                        : 'border-brand-border bg-white hover:bg-brand-cream'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="handoff_preference"
                        checked={draft.handoff_preference === 'public_meetup'}
                        onChange={() => updateDraft({ handoff_preference: 'public_meetup' })}
                        className="text-brand-teal focus:ring-brand-teal"
                      />
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-lg text-brand-muted">
                          local_cafe
                        </span>
                        <span className="text-xs font-medium text-brand-dark">
                          Meet in a public spot (e.g. coffee shop, college gate, park)
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] text-brand-muted">Public campus hub</span>
                  </label>
                </div>
              </div>

              {/* Navigation Actions */}
              <div className="pt-4 border-t border-brand-border flex items-center justify-between">
                <Link
                  to="/"
                  className="px-4 py-2 rounded-full border border-brand-border text-xs font-heading font-medium text-brand-dark hover:bg-brand-cream transition-colors"
                >
                  Save &amp; Exit
                </Link>
                <Button type="submit" variant="teal" size="md">
                  Confirm Location &amp; Continue →
                </Button>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Map Preview */}
          <div className="lg:col-span-6 flex flex-col space-y-4 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-brand-border shadow-subtle space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="font-heading font-bold text-sm text-brand-dark">
                    Borrower View Preview
                  </span>
                  <span className="text-xs text-brand-coral">✦</span>
                </div>
                <div className="flex items-center gap-2">
                  {userGpsLocation && (
                    <span className="px-2 py-0.5 rounded-full font-heading text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                      GPS Active
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full font-heading text-[11px] font-semibold bg-brand-teal-soft text-brand-teal">
                    Safe Radius Active
                  </span>
                </div>
              </div>

              {/* Interactive LocationMap with Current Location & Click Selection */}
              <LocationMap
                latitude={draft.latitude}
                longitude={draft.longitude}
                radiusMeters={350}
                locationName={draft.location_name || 'Pickup Hub'}
                height="460px"
                interactive={true}
                showPublicSimulatorBadge={true}
                currentLocation={userGpsLocation}
                markerLabel="Pickup Point"
                markerIcon="pin_drop"
                onLocationChange={handleMapLocationChange}
                onRequestCurrentLocation={handleUseCurrentLocation}
              />

              <p className="font-sans text-[11.5px] text-brand-muted text-center pt-1">
                Click anywhere on the map to place your pickup point, or use the GPS button to jump to your location.
              </p>

              {/* Truthful Trust & Privacy Value Cards */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-brand-border flex flex-col items-center text-center">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center mb-1 bg-brand-teal-soft text-brand-teal">
                    <span className="material-symbols-outlined text-base">shield</span>
                  </div>
                  <span className="font-heading font-bold text-xs text-brand-dark">Privacy Protected</span>
                  <span className="text-[10px] text-brand-muted">Exact address hidden</span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-brand-border flex flex-col items-center text-center">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center mb-1 bg-brand-teal-soft text-brand-teal">
                    <span className="material-symbols-outlined text-base">verified_user</span>
                  </div>
                  <span className="font-heading font-bold text-xs text-brand-dark">Student Verified</span>
                  <span className="text-[10px] text-brand-muted">Campus ID check</span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-brand-border flex flex-col items-center text-center">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center mb-1 bg-brand-coral-soft text-brand-coral">
                    <span className="material-symbols-outlined text-base">near_me</span>
                  </div>
                  <span className="font-heading font-bold text-xs text-brand-dark">Nearby Pickup</span>
                  <span className="text-[10px] text-brand-muted">Neighborhood hubs</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
