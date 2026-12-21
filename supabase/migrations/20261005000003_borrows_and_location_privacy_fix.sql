-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261005000003_borrows_and_location_privacy_fix.sql
-- FIX LOCATION PRIVACY RLS STATUS CASING & ADD AVAILABILITY CONFLICT INDEX
-- ==============================================================================

-- 1. FIX RLS POLICY FOR EXACT PRIVATE LOCATION
-- The previous policy checked uppercase 'APPROVED', 'HANDED_OVER'.
-- The canonical status in public.borrows is lowercase: 'approved', 'active'.
-- This updated policy checks both lowercase and uppercase for maximum safety.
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
        AND (
          b.status IN ('approved', 'active')
          OR lower(b.status) IN ('approved', 'active', 'handed_over')
        )
    )
  );

-- 2. Performance index for rapid date-conflict and overlap detection
CREATE INDEX IF NOT EXISTS idx_borrows_conflict_lookup 
  ON public.borrows (listing_id, status, start_date, end_date);
