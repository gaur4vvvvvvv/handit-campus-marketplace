import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export interface LocationMapProps {
  latitude: number
  longitude: number
  radiusMeters?: number
  locationName?: string
  interactive?: boolean
  showRadiusOverlay?: boolean
  showPublicSimulatorBadge?: boolean
  showControls?: boolean
  height?: string
  zoom?: number
  markerLabel?: string
  markerIcon?: string
  currentLocation?: { latitude: number; longitude: number } | null
  onLocationChange?: (lat: number, lng: number) => void
  onRequestCurrentLocation?: () => void
  className?: string
}

export const LocationMap: React.FC<LocationMapProps> = ({
  latitude,
  longitude,
  radiusMeters = 350,
  locationName = 'Kalkaji, South Delhi',
  interactive = true,
  showRadiusOverlay = true,
  showPublicSimulatorBadge = false,
  showControls = true,
  height = '500px',
  zoom = 15,
  markerLabel = 'Pickup Point',
  markerIcon = 'location_on',
  currentLocation = null,
  onLocationChange,
  onRequestCurrentLocation,
  className = '',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const circleRef = useRef<L.Circle | null>(null)
  const pickupMarkerRef = useRef<L.Marker | null>(null)
  const currentLocMarkerRef = useRef<L.Marker | null>(null)

  // Custom Leaflet DivIcon for Selected Pickup Point
  const createPickupIcon = (label: string, icon: string) => {
    return L.divIcon({
      className: 'handit-pickup-div-icon',
      html: `
        <div style="transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center; pointer-events: none;">
          <div style="background-color: #008489; color: white; font-family: inherit; font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 9999px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); margin-bottom: 2px; white-space: nowrap; border: 1.5px solid white;">
            ${label}
          </div>
          <div style="width: 28px; height: 28px; border-radius: 50%; background-color: #FF5A5F; border: 2.5px solid white; box-shadow: 0 4px 10px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white;">
            <span class="material-symbols-outlined" style="font-size: 16px; line-height: 1;">${icon}</span>
          </div>
          <div style="width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 6px solid #FF5A5F; margin-top: -1px;"></div>
        </div>
      `,
      iconSize: [30, 44],
      iconAnchor: [15, 44],
    })
  }

  // Custom Leaflet DivIcon for User's Browser GPS Location
  const createCurrentGpsIcon = () => {
    return L.divIcon({
      className: 'handit-gps-div-icon',
      html: `
        <div style="transform: translate(-50%, -50%); position: relative; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; pointer-events: auto;">
          <div style="position: absolute; width: 32px; height: 32px; border-radius: 50%; background-color: rgba(37, 99, 235, 0.25); animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="position: relative; width: 16px; height: 16px; border-radius: 50%; background-color: #2563EB; border: 2.5px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.35);"></div>
        </div>
      `,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    })
  }

  useEffect(() => {
    if (!mapContainerRef.current) return

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [latitude, longitude],
        zoom,
        zoomControl: false,
        attributionControl: false,
        scrollWheelZoom: interactive,
        dragging: interactive,
        touchZoom: interactive,
        doubleClickZoom: interactive,
      })

      // Reliable OpenStreetMap tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        subdomains: ['a', 'b', 'c'],
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map)

      // Add approximate safe-radius circle
      if (showRadiusOverlay) {
        const safeRadius = radiusMeters ?? 350
        const circle = L.circle([latitude, longitude], {
          radius: safeRadius,
          color: '#008489',
          fillColor: '#008489',
          fillOpacity: 0.16,
          weight: 2,
          dashArray: '6, 6',
        }).addTo(map)
        circleRef.current = circle
      }

      // Add pickup marker
      const pickupMarker = L.marker([latitude, longitude], {
        icon: createPickupIcon(markerLabel, markerIcon),
        interactive: false,
      }).addTo(map)
      pickupMarkerRef.current = pickupMarker

      // Add current location marker if initially provided
      if (currentLocation) {
        const gpsMarker = L.marker([currentLocation.latitude, currentLocation.longitude], {
          icon: createCurrentGpsIcon(),
          title: 'Your Current Location',
        }).addTo(map)
        gpsMarker.bindTooltip('Your Location', { permanent: false, direction: 'top', offset: [0, -14] })
        currentLocMarkerRef.current = gpsMarker
      }

      // Handle map clicks to update pickup point
      if (interactive && onLocationChange) {
        map.on('click', (e: L.LeafletMouseEvent) => {
          onLocationChange(e.latlng.lat, e.latlng.lng)
        })
      }

      // Ensure proper sizing after layout
      setTimeout(() => map.invalidateSize(), 100)
      setTimeout(() => map.invalidateSize(), 350)

      mapInstanceRef.current = map
    }

    let resizeObserver: ResizeObserver | null = null
    if (mapContainerRef.current && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize()
        }
      })
      resizeObserver.observe(mapContainerRef.current)
    }

    return () => {
      if (resizeObserver) resizeObserver.disconnect()
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  // Sync pickup coordinates & radius overlay
  useEffect(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([latitude, longitude], mapInstanceRef.current.getZoom())

      if (pickupMarkerRef.current) {
        pickupMarkerRef.current.setLatLng([latitude, longitude])
        pickupMarkerRef.current.setIcon(createPickupIcon(markerLabel, markerIcon))
      }

      if (circleRef.current) {
        circleRef.current.setLatLng([latitude, longitude])
        circleRef.current.setRadius(radiusMeters)
      }
    }
  }, [latitude, longitude, radiusMeters, markerLabel, markerIcon])

  // Sync user's current GPS location marker
  useEffect(() => {
    if (!mapInstanceRef.current) return

    if (currentLocation) {
      if (currentLocMarkerRef.current) {
        currentLocMarkerRef.current.setLatLng([currentLocation.latitude, currentLocation.longitude])
      } else {
        const gpsMarker = L.marker([currentLocation.latitude, currentLocation.longitude], {
          icon: createCurrentGpsIcon(),
          title: 'Your Current Location',
        }).addTo(mapInstanceRef.current)
        gpsMarker.bindTooltip('Your Location', { permanent: false, direction: 'top', offset: [0, -14] })
        currentLocMarkerRef.current = gpsMarker
      }
    } else {
      if (currentLocMarkerRef.current) {
        currentLocMarkerRef.current.remove()
        currentLocMarkerRef.current = null
      }
    }
  }, [currentLocation])

  const handleZoomIn = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomIn()
  }

  const handleZoomOut = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomOut()
  }

  const handleRecenter = () => {
    if (onRequestCurrentLocation) {
      onRequestCurrentLocation()
      return
    }

    if (mapInstanceRef.current) {
      const targetCoords: [number, number] = currentLocation
        ? [currentLocation.latitude, currentLocation.longitude]
        : [latitude, longitude]
      mapInstanceRef.current.flyTo(targetCoords, zoom)
    }
  }

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden shadow-sm border border-brand-border bg-[#F6ECE6] select-none ${className}`}
      style={{ height }}
    >
      {/* Actual Map Container */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top Left: Radius Badge */}
      {showRadiusOverlay && (
        <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-full shadow-sm flex items-center gap-2 border border-brand-border z-20">
          <span className="w-2.5 h-2.5 rounded-full bg-brand-teal animate-pulse" />
          <span className="font-heading text-xs font-semibold text-brand-dark">
            Showing ~{radiusMeters}m Safe Radius
          </span>
        </div>
      )}

      {/* Top Right: Custom Zoom Controls */}
      {showControls && (
        <div className="absolute top-3 right-3 flex flex-col shadow-sm rounded-xl overflow-hidden bg-white border border-brand-border z-20">
          <button
            type="button"
            onClick={handleZoomIn}
            className="w-9 h-9 flex items-center justify-center text-brand-dark hover:bg-brand-cream transition-colors"
            title="Zoom in"
          >
            <span className="material-symbols-outlined text-lg">add</span>
          </button>
          <div className="w-full h-[1px] bg-brand-border" />
          <button
            type="button"
            onClick={handleZoomOut}
            className="w-9 h-9 flex items-center justify-center text-brand-dark hover:bg-brand-cream transition-colors"
            title="Zoom out"
          >
            <span className="material-symbols-outlined text-lg">remove</span>
          </button>
        </div>
      )}

      {/* Bottom Right: GPS / Recenter Button */}
      {showControls && (
        <div className="absolute bottom-3 right-3 flex flex-col gap-2 z-20">
          <button
            type="button"
            onClick={handleRecenter}
            className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md shadow-md flex items-center justify-center text-brand-teal hover:bg-brand-cream transition-all border border-brand-border"
            title={onRequestCurrentLocation ? 'Detect current location' : 'Recenter location'}
          >
            <span className="material-symbols-outlined text-xl">my_location</span>
          </button>
        </div>
      )}

      {/* Bottom Left: Public View Simulator */}
      {showPublicSimulatorBadge && (
        <div className="absolute bottom-3 left-3 max-w-xs bg-white/95 backdrop-blur-md p-3 rounded-2xl shadow-md border border-brand-border z-20">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="material-symbols-outlined text-base text-brand-teal">
              visibility_off
            </span>
            <span className="font-heading text-[11px] uppercase tracking-wide font-bold text-brand-dark">
              Public View Simulator
            </span>
          </div>
          <p className="font-sans text-[11.5px] leading-snug text-brand-muted">
            Prospective borrowers see this general circle centered around{' '}
            <strong className="font-semibold text-brand-dark">{locationName}</strong> without
            identifying your building.
          </p>
        </div>
      )}
    </div>
  )
}
