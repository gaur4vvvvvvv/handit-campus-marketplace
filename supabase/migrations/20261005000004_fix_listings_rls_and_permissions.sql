-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261005000004_fix_listings_rls_and_permissions.sql
-- FIX TABLE-LEVEL PERMISSIONS, GRANT ACCESS & CONFIGURE RLS ON LISTINGS
-- ==============================================================================

-- 1. GRANT SCHEMA & TABLE PRIVILEGES TO authenticated AND anon ROLES
-- In PostgreSQL, RLS policies are only evaluated after table-level privileges succeed.
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Table-level grants for public.listings
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.listings TO authenticated;
GRANT SELECT ON TABLE public.listings TO anon;

-- Table-level grants for public.profiles
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT ON TABLE public.profiles TO anon;

-- Table-level grants for public.borrows
GRANT SELECT, INSERT, UPDATE ON TABLE public.borrows TO authenticated;

-- Table-level grants for wishlists, reviews, conversations, messages
GRANT ALL ON TABLE public.wishlists TO authenticated;
GRANT ALL ON TABLE public.wishlist_items TO authenticated;
GRANT SELECT, INSERT ON TABLE public.reviews TO authenticated;
GRANT SELECT ON TABLE public.reviews TO anon;
GRANT ALL ON TABLE public.conversations TO authenticated;
GRANT ALL ON TABLE public.conversation_members TO authenticated;
GRANT ALL ON TABLE public.messages TO authenticated;

-- Grants on all sequences (for auto-increment / serials if used)
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon;

-- Ensure any future tables created in public schema inherit proper grants
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO anon;

-- ==============================================================================
-- 2. ROW LEVEL SECURITY (RLS) POLICIES ON public.listings
-- ==============================================================================
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;

-- SELECT Policy 1: Authenticated users can view active listings or their own listings (any status)
DROP POLICY IF EXISTS "Active listings are viewable by authenticated users" ON public.listings;
DROP POLICY IF EXISTS "Active listings are viewable by all" ON public.listings;
DROP POLICY IF EXISTS "Listings are viewable by authenticated users" ON public.listings;

CREATE POLICY "Active listings are viewable by authenticated users"
  ON public.listings
  FOR SELECT
  TO authenticated
  USING (status = 'active' OR owner_id = auth.uid());

-- SELECT Policy 2: Anonymous users can discover active listings on Explore page (read-only)
DROP POLICY IF EXISTS "Active listings are viewable by anon" ON public.listings;
CREATE POLICY "Active listings are viewable by anon"
  ON public.listings
  FOR SELECT
  TO anon
  USING (status = 'active');

-- INSERT Policy: Authenticated users can create listings ONLY where owner_id = auth.uid()
-- Anonymous users cannot insert because this policy is restricted TO authenticated.
DROP POLICY IF EXISTS "Users can create their own listings" ON public.listings;
CREATE POLICY "Users can create their own listings"
  ON public.listings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

-- UPDATE Policy: Authenticated users can update ONLY their own listings
DROP POLICY IF EXISTS "Users can update their own listings" ON public.listings;
CREATE POLICY "Users can update their own listings"
  ON public.listings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- DELETE Policy: Authenticated users can delete ONLY their own listings
DROP POLICY IF EXISTS "Users can delete their own listings" ON public.listings;
CREATE POLICY "Users can delete their own listings"
  ON public.listings
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);

-- ==============================================================================
-- 3. ENSURE PROFILES RLS & UPSERT PERMISSIONS
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profile information viewable by authenticated users" ON public.profiles;
CREATE POLICY "Public profile information viewable by authenticated users"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Public profiles viewable by anon" ON public.profiles;
CREATE POLICY "Public profiles viewable by anon"
  ON public.profiles
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ==============================================================================
-- 4. ENSURE STORAGE BUCKET: listing-photos
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'listing-photos',
  'listing-photos',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Listing photos are publicly accessible" ON storage.objects;
CREATE POLICY "Listing photos are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'listing-photos');

DROP POLICY IF EXISTS "Authenticated users can upload listing photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload listing photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'listing-photos');
