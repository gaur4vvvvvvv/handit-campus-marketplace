import { useState, useEffect } from 'react'

export interface Coordinates {
  latitude: number
  longitude: number
}

export interface UserLocation extends Coordinates {
  name: string
  isFallback: boolean
  error?: string
}

/**
 * Sensible fallback location: Kalkaji, South Delhi (the anchor campus zone used in the Stitch design).
 * Coordinates: 28.5355° N, 77.2588° E
 */
export const DEFAULT_CAMPUS_LOCATION: UserLocation = {
  latitude: 28.5355,
  longitude: 77.2588,
  name: 'Kalkaji, South Delhi',
  isFallback: true,
}

/**
 * Campus & neighborhood presets for quick pickup point selection.
 */
export const CAMPUS_PRESETS = [
  { name: 'Kalkaji / Deshbandhu College', latitude: 28.5355, longitude: 77.2588 },
  { name: 'North Campus (DU Vishwavidyalaya)', latitude: 28.6900, longitude: 77.2074 },
  { name: 'South Campus (Satya Niketan / DU)', latitude: 28.5833, longitude: 77.1667 },
  { name: 'Hauz Khas / IIT Delhi', latitude: 28.5450, longitude: 77.1926 },
  { name: 'Noida Sector 62 / Knowledge Hub', latitude: 28.6280, longitude: 77.3649 },
]

/**
 * Supported radius options matching the Handit Stitch design.
 */
export const RADIUS_OPTIONS = [
  { value: 1, label: '1 km — Campus', shortLabel: '1 km' },
  { value: 3, label: '3 km — Local', shortLabel: '3 km' },
  { value: 5, label: '5 km — Zone', shortLabel: '5 km' },
  { value: 10, label: '10 km — NCR', shortLabel: '10 km' },
] as const

export type RadiusValue = (typeof RADIUS_OPTIONS)[number]['value']

/**
 * Calculates the great-circle distance between two points in kilometers using the Haversine formula.
 */
export function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  if (lat1 === lat2 && lon1 === lon2) return 0

  const R = 6371 // Earth radius in kilometers
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  const distance = R * c

  return Math.round(distance * 10) / 10 // Rounded to 1 decimal place
}

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/**
 * Formats a distance in kilometers into a human-readable neighborhood string.
 * Example: "0.8 km • Kalkaji" or "1.2 km away"
 */
export function formatDistance(distanceKm: number, locationName?: string): string {
  const distanceStr = distanceKm < 0.2 ? '< 200m' : distanceKm < 1 ? `${Math.round(distanceKm * 1000)}m` : `${distanceKm.toFixed(1)} km`

  if (locationName) {
    // Keep location name concise
    const shortLocation = locationName.split(',')[0].trim()
    return `${distanceStr} • ${shortLocation}`
  }

  return `${distanceStr} away`
}

/**
 * Offsets coordinates slightly (~150-250m) so that exact residential coordinates are never exposed publicly.
 * Uses a deterministic hash based on listing ID or coordinates so the approximate zone remains stable.
 */
export function getApproximateCoordinates(lat: number, lon: number, seed: string = 'handit'): Coordinates {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i)
    hash |= 0
  }
  const angle = ((Math.abs(hash) % 360) * Math.PI) / 180
  const offsetDistance = 0.0015 + ((Math.abs(hash * 31) % 100) / 100) * 0.001
  const latOffset = Math.cos(angle) * offsetDistance
  const lonOffset = Math.sin(angle) * offsetDistance

  return {
    latitude: Number((lat + latOffset).toFixed(5)),
    longitude: Number((lon + lonOffset).toFixed(5)),
  }
}

/**
 * Hook to retrieve user's real geolocation coordinates using browser navigator.geolocation.
 * Falls back gracefully to DEFAULT_CAMPUS_LOCATION if denied, timed out, or unavailable.
 */
export function useUserLocation(): UserLocation {
  const [location, setLocation] = useState<UserLocation>(DEFAULT_CAMPUS_LOCATION)

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocation({
        ...DEFAULT_CAMPUS_LOCATION,
        isFallback: true,
        error: 'Geolocation is not supported by your browser',
      })
      return
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          name: 'Current Location',
          isFallback: false,
        })
      },
      (err) => {
        // Fall back gracefully without crashing or interrupting the user
        setLocation({
          ...DEFAULT_CAMPUS_LOCATION,
          isFallback: true,
          error: err.message,
        })
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      }
    )
  }, [])

  return location
}

export type GeolocationResult =
  | { success: true; coords: Coordinates }
  | { success: false; code: 'denied' | 'unavailable' | 'timeout' | 'unsupported'; message: string }

/**
 * Deliberate, Promise-based browser Geolocation helper that cleanly categorizes error states.
 */
export async function getCurrentPositionSafe(options?: PositionOptions): Promise<GeolocationResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      success: false,
      code: 'unsupported',
      message: 'Geolocation is not supported by your browser.',
    }
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          success: true,
          coords: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        })
      },
      (error) => {
        let code: 'denied' | 'unavailable' | 'timeout' = 'unavailable'
        let message = 'Unable to determine your current location.'

        if (error.code === error.PERMISSION_DENIED) {
          code = 'denied'
          message = 'Location access was denied. Please allow location permissions in your browser or select your pickup point directly on the map.'
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          code = 'unavailable'
          message = 'GPS signal unavailable. You can tap your pickup point directly on the map or choose a campus preset.'
        } else if (error.code === error.TIMEOUT) {
          code = 'timeout'
          message = 'Location detection timed out. Please try again or tap your pickup point on the map.'
        }

        resolve({ success: false, code, message })
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
        ...options,
      }
    )
  })
}

/**
 * Reverse geocodes coordinates to a friendly neighborhood / locality name using OpenStreetMap Nominatim.
 */
export async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=16&addressdetails=1`,
      {
        headers: {
          'Accept-Language': 'en',
        },
      }
    )
    if (!res.ok) return null
    const data = await res.json()
    const addr = data.address || {}
    const place =
      addr.suburb ||
      addr.neighbourhood ||
      addr.residential ||
      addr.quarter ||
      addr.amenity ||
      addr.road ||
      addr.city_district ||
      addr.town ||
      addr.village ||
      data.name
    const city = addr.city || addr.state_district || addr.state || ''

    if (place && city && !place.includes(city)) {
      return `${place}, ${city}`
    }
    return place || (data.display_name ? data.display_name.split(',').slice(0, 2).join(',').trim() : null)
  } catch (err) {
    console.warn('[geo] Reverse geocode error:', err)
    return null
  }
}

