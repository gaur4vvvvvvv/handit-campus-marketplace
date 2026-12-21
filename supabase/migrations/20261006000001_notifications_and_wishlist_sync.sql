-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261006000001_notifications_and_wishlist_sync.sql
-- NOTIFICATION INFRASTRUCTURE, DISCOVERY & WISHLIST POLICIES
-- ==============================================================================

-- 1. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN (
    'borrow_request',
    'borrow_approved',
    'borrow_declined',
    'borrow_active',
    'borrow_returned',
    'review_received'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for high-performance notification feeds
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications(user_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Grant table privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO authenticated;

-- RLS Policies for Notifications
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.notifications;
CREATE POLICY "Users can delete their own notifications"
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users or triggers can insert notifications" ON public.notifications;
CREATE POLICY "Authenticated users or triggers can insert notifications"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- 2. ENSURE WISHLISTS TABLE PERMISSIONS ARE ACTIVE
GRANT ALL ON TABLE public.wishlists TO authenticated;
GRANT ALL ON TABLE public.wishlist_items TO authenticated;

-- 3. AUTOMATIC NOTIFICATION DISPATCH TRIGGER FOR BORROWS
CREATE OR REPLACE FUNCTION public.notify_on_borrow_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item_title TEXT;
  borrower_name TEXT;
  lender_name TEXT;
BEGIN
  -- Get listing title
  SELECT COALESCE(title, 'gear item') INTO item_title
  FROM public.listings
  WHERE id = NEW.listing_id;

  -- 1. On INSERT with status = 'requested': Notify Lender
  IF TG_OP = 'INSERT' AND NEW.status = 'requested' THEN
    SELECT COALESCE(display_name, legal_name, 'A student') INTO borrower_name
    FROM public.profiles
    WHERE id = NEW.borrower_id;

    INSERT INTO public.notifications (
      user_id,
      actor_id,
      type,
      title,
      message,
      link_url
    ) VALUES (
      NEW.lender_id,
      NEW.borrower_id,
      'borrow_request',
      'New Borrow Request',
      COALESCE(borrower_name, 'A student') || ' requested to borrow ' || COALESCE(item_title, 'your item') || '.',
      '/activity'
    );

  -- 2. On UPDATE status changes
  ELSIF TG_OP = 'UPDATE' AND OLD.status <> NEW.status THEN
    SELECT COALESCE(display_name, legal_name, 'Lender') INTO lender_name
    FROM public.profiles
    WHERE id = NEW.lender_id;

    IF NEW.status = 'approved' THEN
      INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        title,
        message,
        link_url
      ) VALUES (
        NEW.borrower_id,
        NEW.lender_id,
        'borrow_approved',
        'Borrow Request Approved!',
        COALESCE(lender_name, 'Lender') || ' approved your request for ' || COALESCE(item_title, 'the item') || '. Pickup location is unlocked!',
        '/items/' || NEW.listing_id
      );

    ELSIF NEW.status = 'declined' THEN
      INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        title,
        message,
        link_url
      ) VALUES (
        NEW.borrower_id,
        NEW.lender_id,
        'borrow_declined',
        'Borrow Request Declined',
        COALESCE(lender_name, 'Lender') || ' declined your request for ' || COALESCE(item_title, 'the item') || '.',
        '/activity'
      );

    ELSIF NEW.status = 'active' THEN
      INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        title,
        message,
        link_url
      ) VALUES (
        NEW.borrower_id,
        NEW.lender_id,
        'borrow_active',
        'Handover Confirmed',
        'Your loan for ' || COALESCE(item_title, 'the item') || ' is now active.',
        '/activity'
      );

    ELSIF NEW.status = 'returned' THEN
      INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        title,
        message,
        link_url
      ) VALUES (
        NEW.borrower_id,
        NEW.lender_id,
        'borrow_returned',
        'Return Completed',
        'Return confirmed for ' || COALESCE(item_title, 'the item') || '. Please leave a review!',
        '/activity'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_borrow ON public.borrows;
CREATE TRIGGER trg_notify_on_borrow
  AFTER INSERT OR UPDATE ON public.borrows
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_borrow_lifecycle();

-- 4. AUTOMATIC NOTIFICATION DISPATCH TRIGGER FOR REVIEWS
CREATE OR REPLACE FUNCTION public.notify_on_new_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  reviewer_name TEXT;
BEGIN
  SELECT COALESCE(display_name, legal_name, 'A student') INTO reviewer_name
  FROM public.profiles
  WHERE id = NEW.reviewer_id;

  INSERT INTO public.notifications (
    user_id,
    actor_id,
    type,
    title,
    message,
    link_url
  ) VALUES (
    NEW.reviewee_id,
    NEW.reviewer_id,
    'review_received',
    'New Review Received',
    COALESCE(reviewer_name, 'A student') || ' left you a ' || NEW.rating || '-star review!',
    '/profile'
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_on_review ON public.reviews;
CREATE TRIGGER trg_notify_on_review
  AFTER INSERT ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_new_review();
