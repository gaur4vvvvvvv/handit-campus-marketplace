-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261005000001_listing_photos_bucket.sql
-- Create Public Storage Bucket: listing-photos with strict ownership policies
-- ==============================================================================

-- 1. Create the public listing-photos bucket (public = true)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'listing-photos',
  'listing-photos',
  true, -- PUBLIC bucket: Marketplace item images must be visible to students browsing
  5242880, -- 5 MB max per image
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- 2. Storage RLS Policies for listing-photos
-- Path structure: listing-photos/{userId}/{filename}

-- Public can read all listing photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public can view listing photos'
  ) THEN
    CREATE POLICY "Public can view listing photos"
      ON storage.objects
      FOR SELECT
      TO public
      USING (bucket_id = 'listing-photos');
  END IF;
END $$;

-- Authenticated users can upload listing photos ONLY into their own folder (folder name = auth.uid())
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can upload listing photos'
  ) THEN
    CREATE POLICY "Authenticated users can upload listing photos"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'listing-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;

-- Authenticated users can update only their own uploaded listing photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can update own listing photos'
  ) THEN
    CREATE POLICY "Users can update own listing photos"
      ON storage.objects
      FOR UPDATE
      TO authenticated
      USING (
        bucket_id = 'listing-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
      )
      WITH CHECK (
        bucket_id = 'listing-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;

-- Authenticated users can delete only their own uploaded listing photos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users can delete own listing photos'
  ) THEN
    CREATE POLICY "Users can delete own listing photos"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (
        bucket_id = 'listing-photos'
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;
