-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261005000002_location_privacy_fix.sql
-- SECURE LOCATION ARCHITECTURE & PRIVACY PROTECTION
-- ==============================================================================

-- 1. Ensure public.listings has explicit approximate coordinate columns
ALTER TABLE public.listings 
  ADD COLUMN IF NOT EXISTS approximate_latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS approximate_longitude DOUBLE PRECISION;

-- Populate approximate columns from existing latitude/longitude if empty
UPDATE public.listings
SET 
  approximate_latitude = COALESCE(approximate_latitude, latitude),
  approximate_longitude = COALESCE(approximate_longitude, longitude)
WHERE approximate_latitude IS NULL OR approximate_longitude IS NULL;

-- 2. Create the private listing locations table
-- Contains the exact physical coordinates and private address instructions.
-- STRICTLY PROTECTED BY RLS: Only the listing owner and approved borrowers can access.
CREATE TABLE IF NOT EXISTS public.listing_private_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exact_latitude DOUBLE PRECISION NOT NULL,
  exact_longitude DOUBLE PRECISION NOT NULL,
  exact_address TEXT,
  pickup_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_listing_private_locations_listing UNIQUE (listing_id)
);

-- Indexes for fast query performance
CREATE INDEX IF NOT EXISTS idx_listing_private_locations_listing ON public.listing_private_locations(listing_id);
CREATE INDEX IF NOT EXISTS idx_listing_private_locations_owner ON public.listing_private_locations(owner_id);

-- Enable Row Level Security on private locations
ALTER TABLE public.listing_private_locations ENABLE ROW LEVEL SECURITY;

-- 3. RLS POLICIES FOR PRIVATE LOCATIONS

-- SELECT: Only the owner, OR an approved borrower for this listing, can view exact location
DROP POLICY IF EXISTS "Owners and approved borrowers view exact location" ON public.listing_private_locations;
CREATE POLICY "Owners and approved borrowers view exact location"
  ON public.listing_private_locations
  FOR SELECT
  TO authenticated
  USING (
    owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.borrows b
      WHERE b.listing_id = listing_private_locations.listing_id
        AND b.borrower_id = auth.uid()
        AND b.status IN ('APPROVED', 'HANDED_OVER')
    )
  );

-- INSERT: Only the listing owner can insert private location records
DROP POLICY IF EXISTS "Owners can insert exact location" ON public.listing_private_locations;
CREATE POLICY "Owners can insert exact location"
  ON public.listing_private_locations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id AND l.owner_id = auth.uid()
    )
  );

-- UPDATE: Only the listing owner can update their exact location
DROP POLICY IF EXISTS "Owners can update exact location" ON public.listing_private_locations;
CREATE POLICY "Owners can update exact location"
  ON public.listing_private_locations
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- DELETE: Only the listing owner can delete their exact location
DROP POLICY IF EXISTS "Owners can delete exact location" ON public.listing_private_locations;
CREATE POLICY "Owners can delete exact location"
  ON public.listing_private_locations
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);

-- 4. Secure RPC function: Atomic listing creation with server-side coordinate approximation
-- This ensures exact coordinates NEVER touch the public.listings table.
CREATE OR REPLACE FUNCTION public.create_listing_with_private_location(
  p_title TEXT,
  p_description TEXT,
  p_category TEXT,
  p_condition TEXT,
  p_daily_price NUMERIC,
  p_replacement_value NUMERIC,
  p_security_deposit_amount NUMERIC,
  p_location_name TEXT,
  p_exact_latitude DOUBLE PRECISION,
  p_exact_longitude DOUBLE PRECISION,
  p_exact_address TEXT,
  p_pickup_notes TEXT,
  p_max_radius_km NUMERIC,
  p_photo_urls TEXT[],
  p_specs JSONB,
  p_included_accessories TEXT[],
  p_handoff_preference TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id UUID;
  v_approx_lat DOUBLE PRECISION;
  v_approx_lng DOUBLE PRECISION;
  v_hash_int BIGINT;
  v_angle DOUBLE PRECISION;
  v_offset DOUBLE PRECISION;
  v_new_listing_id UUID;
BEGIN
  -- Verify authenticated session
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a listing';
  END IF;

  -- Server-side deterministic displacement (~180-260m)
  -- 1 degree latitude is approx 111,000m. 0.0018 degrees is approx 200m.
  -- Uses md5 hash so the offset is fixed, deterministic, and non-reversible.
  v_hash_int := ('x' || substr(md5(p_title || p_exact_latitude::text || p_exact_longitude::text || v_user_id::text), 1, 8))::bit(32)::bigint;
  v_angle := (abs(v_hash_int) % 360) * (pi() / 180.0);
  v_offset := 0.0016 + ((abs(v_hash_int / 31) % 100) / 100.0) * 0.0008;

  v_approx_lat := round((p_exact_latitude + cos(v_angle) * v_offset)::numeric, 5);
  v_approx_lng := round((p_exact_longitude + sin(v_angle) * v_offset)::numeric, 5);

  -- 1. Insert into public.listings (ONLY APPROXIMATE COORDINATES, NEVER EXACT)
  INSERT INTO public.listings (
    owner_id,
    title,
    description,
    category,
    condition,
    daily_price,
    replacement_value,
    security_deposit_amount,
    location_name,
    latitude,
    longitude,
    approximate_latitude,
    approximate_longitude,
    max_radius_km,
    photo_urls,
    specs,
    included_accessories,
    handoff_preference,
    status,
    is_available
  ) VALUES (
    v_user_id,
    p_title,
    p_description,
    p_category,
    p_condition,
    p_daily_price,
    p_replacement_value,
    p_security_deposit_amount,
    p_location_name,
    v_approx_lat,
    v_approx_lng,
    v_approx_lat,
    v_approx_lng,
    p_max_radius_km,
    p_photo_urls,
    p_specs,
    p_included_accessories,
    p_handoff_preference,
    'active',
    true
  )
  RETURNING id INTO v_new_listing_id;

  -- 2. Insert into public.listing_private_locations (EXACT COORDINATES PROTECTED BY RLS)
  INSERT INTO public.listing_private_locations (
    listing_id,
    owner_id,
    exact_latitude,
    exact_longitude,
    exact_address,
    pickup_notes
  ) VALUES (
    v_new_listing_id,
    v_user_id,
    p_exact_latitude,
    p_exact_longitude,
    p_exact_address,
    p_pickup_notes
  );

  RETURN jsonb_build_object(
    'id', v_new_listing_id,
    'approximate_latitude', v_approx_lat,
    'approximate_longitude', v_approx_lng,
    'location_name', p_location_name
  );
END;
$$;
