-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Initial Supabase PostgreSQL Schema & Security Policies
-- Migration: 20261005000000_handit_initial_schema.sql
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 1. PROFILES TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  legal_name TEXT,
  display_name TEXT,
  date_of_birth DATE,
  student_verification_status TEXT NOT NULL DEFAULT 'pending' 
    CHECK (student_verification_status IN ('pending', 'verified', 'rejected')),
  student_id_storage_path TEXT, -- Reference to private storage bucket 'student-ids'
  student_id_submitted_at TIMESTAMPTZ,
  student_verified_at TIMESTAMPTZ,
  avatar_url TEXT,
  bio TEXT,
  neighborhood TEXT,
  rating_average NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  rating_count INTEGER NOT NULL DEFAULT 0,
  items_lent_count INTEGER NOT NULL DEFAULT 0,
  items_borrowed_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Profiles indexes
CREATE INDEX IF NOT EXISTS idx_profiles_verification ON public.profiles(student_verification_status);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles RLS Policies
CREATE POLICY "Public profile information viewable by authenticated users"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ==============================================================================
-- 2. LISTINGS TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Books', 'Electronics', 'Formal Wear', 'Sports', 'Art', 'Tools', 'Instruments', 'Other'
  )),
  condition TEXT NOT NULL CHECK (condition IN (
    'Like New', 'Excellent', 'Good', 'Fair'
  )),
  daily_price NUMERIC(10, 2) NOT NULL CHECK (daily_price >= 0),
  replacement_value NUMERIC(10, 2) CHECK (replacement_value >= 0),
  security_deposit_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (security_deposit_amount >= 0),
  location_name TEXT NOT NULL, -- General area/neighborhood, NOT private flat number
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  max_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 5.0,
  photo_urls TEXT[] NOT NULL DEFAULT '{}',
  specs JSONB NOT NULL DEFAULT '{}'::jsonb,
  included_accessories TEXT[] NOT NULL DEFAULT '{}',
  handoff_preference TEXT NOT NULL DEFAULT 'public_meetup' 
    CHECK (handoff_preference IN ('public_meetup', 'hostel_gate', 'custom_agreed')),
  status TEXT NOT NULL DEFAULT 'active' 
    CHECK (status IN ('active', 'paused', 'archived', 'borrowed')),
  is_available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Listings indexes
CREATE INDEX IF NOT EXISTS idx_listings_owner ON public.listings(owner_id);
CREATE INDEX IF NOT EXISTS idx_listings_category ON public.listings(category);
CREATE INDEX IF NOT EXISTS idx_listings_status ON public.listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_geo ON public.listings(latitude, longitude);

-- Enable RLS on listings
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;

-- Listings RLS Policies
CREATE POLICY "Active listings are viewable by authenticated users"
  ON public.listings
  FOR SELECT
  TO authenticated
  USING (status = 'active' OR owner_id = auth.uid());

CREATE POLICY "Users can create their own listings"
  ON public.listings
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update their own listings"
  ON public.listings
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can delete their own listings"
  ON public.listings
  FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);

-- ==============================================================================
-- 3. BORROWS TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.borrows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE RESTRICT,
  borrower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
  status TEXT NOT NULL DEFAULT 'requested' 
    CHECK (status IN ('requested', 'approved', 'declined', 'active', 'returned', 'cancelled')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ,
  declined_at TIMESTAMPTZ,
  borrowed_at TIMESTAMPTZ,
  returned_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  borrower_note TEXT,
  handoff_location_notes TEXT,
  condition_pickup_notes TEXT,
  condition_return_notes TEXT,
  -- Future extensible columns reserved for deferred features:
  payment_id TEXT,
  payment_status TEXT DEFAULT 'unpaid',
  security_deposit_status TEXT DEFAULT 'none',
  handoff_qr_hash TEXT,
  return_qr_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_borrower_not_lender CHECK (borrower_id <> lender_id),
  CONSTRAINT check_dates CHECK (end_date >= start_date)
);

-- Borrows indexes
CREATE INDEX IF NOT EXISTS idx_borrows_listing ON public.borrows(listing_id);
CREATE INDEX IF NOT EXISTS idx_borrows_borrower ON public.borrows(borrower_id);
CREATE INDEX IF NOT EXISTS idx_borrows_lender ON public.borrows(lender_id);
CREATE INDEX IF NOT EXISTS idx_borrows_status ON public.borrows(status);

-- Enable RLS on borrows
ALTER TABLE public.borrows ENABLE ROW LEVEL SECURITY;

-- Borrows RLS Policies
CREATE POLICY "Borrow participants can view their borrow records"
  ON public.borrows
  FOR SELECT
  TO authenticated
  USING (auth.uid() = borrower_id OR auth.uid() = lender_id);

CREATE POLICY "Borrowers can create borrow requests"
  ON public.borrows
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = borrower_id AND borrower_id <> lender_id);

CREATE POLICY "Borrow participants can update their borrow records"
  ON public.borrows
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = borrower_id OR auth.uid() = lender_id)
  WITH CHECK (auth.uid() = borrower_id OR auth.uid() = lender_id);

-- ==============================================================================
-- 4. CONVERSATIONS & CONVERSATION_MEMBERS TABLES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  borrow_id UUID REFERENCES public.borrows(id) ON DELETE SET NULL,
  last_message_preview TEXT,
  last_message_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_read_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT unique_conversation_member UNIQUE (conversation_id, user_id)
);

-- Conversation indexes
CREATE INDEX IF NOT EXISTS idx_conversation_members_user ON public.conversation_members(user_id);
CREATE INDEX IF NOT EXISTS idx_conversation_members_conv ON public.conversation_members(conversation_id);

-- Enable RLS on conversations and members
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;

-- Conversations RLS Policies
CREATE POLICY "Users can view conversations they belong to"
  ON public.conversations
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_members.conversation_id = conversations.id
        AND conversation_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Authenticated users can create conversations"
  ON public.conversations
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Conversation Members RLS Policies
CREATE POLICY "Members can view participants of their conversations"
  ON public.conversation_members
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = conversation_members.conversation_id
        AND cm.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can add members to conversation"
  ON public.conversation_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = conversation_members.conversation_id
        AND cm.user_id = auth.uid()
    )
  );

-- ==============================================================================
-- 5. MESSAGES TABLE
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  attachment_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Messages indexes
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON public.messages(sender_id);

-- Enable RLS on messages
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Messages RLS Policies
CREATE POLICY "Conversation members can read messages"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_members.conversation_id = messages.conversation_id
        AND conversation_members.user_id = auth.uid()
    )
  );

CREATE POLICY "Conversation members can send messages"
  ON public.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM public.conversation_members
      WHERE conversation_members.conversation_id = messages.conversation_id
        AND conversation_members.user_id = auth.uid()
    )
  );

-- ==============================================================================
-- 6. WISHLISTS & WISHLIST_ITEMS TABLES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_wishlist_name UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id UUID NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_wishlist_listing UNIQUE (wishlist_id, listing_id)
);

-- Wishlist indexes
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON public.wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_wishlist ON public.wishlist_items(wishlist_id);

-- Enable RLS on wishlists and items
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

-- Wishlists RLS Policies
CREATE POLICY "Users can view their own wishlists"
  ON public.wishlists
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own wishlists"
  ON public.wishlists
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own wishlists"
  ON public.wishlists
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own wishlists"
  ON public.wishlists
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Wishlist Items RLS Policies
CREATE POLICY "Users can view items in their own wishlists"
  ON public.wishlist_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.wishlists
      WHERE wishlists.id = wishlist_items.wishlist_id
        AND wishlists.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can add items to their own wishlists"
  ON public.wishlist_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.wishlists
      WHERE wishlists.id = wishlist_items.wishlist_id
        AND wishlists.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can remove items from their own wishlists"
  ON public.wishlist_items
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.wishlists
      WHERE wishlists.id = wishlist_items.wishlist_id
        AND wishlists.user_id = auth.uid()
    )
  );

-- ==============================================================================
-- 7. REVIEWS TABLE (TWO-WAY RATING AFTER COMPLETED BORROW)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  borrow_id UUID NOT NULL REFERENCES public.borrows(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('borrower_to_lender', 'lender_to_borrower')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT check_reviewer_not_reviewee CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT unique_borrow_reviewer UNIQUE (borrow_id, reviewer_id)
);

-- Reviews indexes
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON public.reviews(reviewee_id);
CREATE INDEX IF NOT EXISTS idx_reviews_borrow ON public.reviews(borrow_id);

-- Enable RLS on reviews
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Reviews RLS Policies
CREATE POLICY "Reviews are viewable by authenticated users"
  ON public.reviews
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Eligible participants can review completed borrows"
  ON public.reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = reviewer_id
    AND EXISTS (
      SELECT 1 FROM public.borrows b
      WHERE b.id = reviews.borrow_id
        AND b.status IN ('returned', 'completed')
        AND (
          (b.borrower_id = auth.uid() AND b.lender_id = reviews.reviewee_id)
          OR
          (b.lender_id = auth.uid() AND b.borrower_id = reviews.reviewee_id)
        )
    )
  );

-- No updates to submitted reviews to preserve trust integrity
CREATE POLICY "Submitted reviews cannot be altered"
  ON public.reviews
  FOR UPDATE
  TO authenticated
  USING (false);

-- ==============================================================================
-- 8. AUTOMATIC PROFILE CREATION TRIGGER ON AUTH.USERS
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    display_name,
    legal_name,
    avatar_url,
    student_verification_status,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NEW.raw_user_meta_data->>'avatar_url',
    'pending',
    now(),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
    updated_at = now();

  -- Create a default "Favorites" wishlist for the new user
  INSERT INTO public.wishlists (user_id, name, is_default)
  VALUES (NEW.id, 'My Favorites', true)
  ON CONFLICT (user_id, name) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 9. REVIEW AGGREGATION TRIGGER (UPDATE PROFILE RATING AUTOMATICALLY)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  avg_score NUMERIC(3, 2);
  tot_count INTEGER;
BEGIN
  SELECT 
    COALESCE(ROUND(AVG(rating)::numeric, 2), 0.00),
    COUNT(*)
  INTO avg_score, tot_count
  FROM public.reviews
  WHERE reviewee_id = NEW.reviewee_id;

  UPDATE public.profiles
  SET 
    rating_average = avg_score,
    rating_count = tot_count,
    updated_at = now()
  WHERE id = NEW.reviewee_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_review_created ON public.reviews;
CREATE TRIGGER on_review_created
  AFTER INSERT ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_review();

-- ==============================================================================
-- 10. PRIVATE STORAGE BUCKET: student-ids & RLS POLICIES
-- ==============================================================================
-- Create the private student-ids bucket (public = false)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'student-ids',
  'student-ids',
  false, -- STRICTLY PRIVATE. NEVER PUBLIC.
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Storage RLS Policies for student-ids
-- Path structure: student-ids/{user_id}/{filename}

CREATE POLICY "Authenticated users can upload own student ID"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'student-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can only read their own student ID"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'student-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can update their own student ID"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'student-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'student-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete their own student ID"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'student-ids'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
