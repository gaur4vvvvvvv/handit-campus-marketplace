-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261006000000_trust_safety_reviews_lifecycle.sql
-- TRUST, SAFETY, REVIEWS & TRANSACTION COMPLETION
-- ==============================================================================

-- 1. PUBLIC READ ACCESS FOR REVIEWS
-- Reviews are public community feedback and should be readable by both anon and authenticated users
GRANT SELECT ON TABLE public.reviews TO anon;

DROP POLICY IF EXISTS "Reviews are viewable by authenticated users" ON public.reviews;
DROP POLICY IF EXISTS "Reviews are viewable by everyone" ON public.reviews;

CREATE POLICY "Reviews are viewable by everyone"
  ON public.reviews
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- 2. HARDENED BORROW STATUS TRANSITION FUNCTION & TRIGGER
-- Enforces the strict borrow state machine in PostgreSQL:
-- requested -> approved | declined | cancelled
-- approved  -> active | cancelled
-- active    -> returned
-- returned  -> terminal (immutable)
-- declined  -> terminal (immutable)
-- cancelled -> terminal (immutable)

CREATE OR REPLACE FUNCTION public.validate_and_sync_borrow_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Prevent altering immutable core relationship fields
  IF NEW.listing_id <> OLD.listing_id THEN
    RAISE EXCEPTION 'Cannot modify listing_id of an existing borrow request';
  END IF;

  IF NEW.borrower_id <> OLD.borrower_id THEN
    RAISE EXCEPTION 'Cannot modify borrower_id of an existing borrow request';
  END IF;

  IF NEW.lender_id <> OLD.lender_id THEN
    RAISE EXCEPTION 'Cannot modify lender_id of an existing borrow request';
  END IF;

  IF NEW.total_price <> OLD.total_price THEN
    RAISE EXCEPTION 'Cannot modify total_price of an existing borrow request';
  END IF;

  -- If status is unchanged, allow regular timestamp or note updates
  IF NEW.status = OLD.status THEN
    NEW.updated_at = now();
    RETURN NEW;
  END IF;

  -- Validate allowed status transitions
  IF OLD.status = 'requested' THEN
    IF NEW.status = 'approved' THEN
      IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.lender_id THEN
        RAISE EXCEPTION 'Only the lender can approve this borrow request';
      END IF;
      NEW.approved_at = COALESCE(NEW.approved_at, now());
    ELSIF NEW.status = 'declined' THEN
      IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.lender_id THEN
        RAISE EXCEPTION 'Only the lender can decline this borrow request';
      END IF;
      NEW.declined_at = COALESCE(NEW.declined_at, now());
    ELSIF NEW.status = 'cancelled' THEN
      IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.borrower_id THEN
        RAISE EXCEPTION 'Only the borrower can cancel this borrow request';
      END IF;
      NEW.cancelled_at = COALESCE(NEW.cancelled_at, now());
    ELSE
      RAISE EXCEPTION 'Invalid status transition from requested to %', NEW.status;
    END IF;

  ELSIF OLD.status = 'approved' THEN
    IF NEW.status = 'active' THEN
      IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.lender_id AND auth.uid() <> OLD.borrower_id THEN
        RAISE EXCEPTION 'Only borrow participants can mark an approved loan as active';
      END IF;
      NEW.borrowed_at = COALESCE(NEW.borrowed_at, now());
      -- Mark listing as unavailable while loaned out
      UPDATE public.listings
      SET is_available = false, updated_at = now()
      WHERE id = NEW.listing_id;

    ELSIF NEW.status = 'cancelled' THEN
      IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.lender_id AND auth.uid() <> OLD.borrower_id THEN
        RAISE EXCEPTION 'Only borrow participants can cancel an approved loan';
      END IF;
      NEW.cancelled_at = COALESCE(NEW.cancelled_at, now());
    ELSE
      RAISE EXCEPTION 'Invalid status transition from approved to %', NEW.status;
    END IF;

  ELSIF OLD.status = 'active' THEN
    IF NEW.status = 'returned' THEN
      IF auth.uid() IS NOT NULL AND auth.uid() <> OLD.lender_id THEN
        RAISE EXCEPTION 'Only the lender can confirm the item return';
      END IF;
      NEW.returned_at = COALESCE(NEW.returned_at, now());

      -- Mark listing as available again
      UPDATE public.listings
      SET is_available = true, updated_at = now()
      WHERE id = NEW.listing_id;

      -- Increment transaction counters on profiles
      UPDATE public.profiles
      SET items_lent_count = items_lent_count + 1, updated_at = now()
      WHERE id = NEW.lender_id;

      UPDATE public.profiles
      SET items_borrowed_count = items_borrowed_count + 1, updated_at = now()
      WHERE id = NEW.borrower_id;
    ELSE
      RAISE EXCEPTION 'Invalid status transition from active to %', NEW.status;
    END IF;

  ELSIF OLD.status IN ('declined', 'cancelled', 'returned') THEN
    RAISE EXCEPTION 'Cannot transition from terminal status "%"', OLD.status;
  END IF;

  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_borrow_status_change ON public.borrows;

CREATE TRIGGER on_borrow_status_change
  BEFORE UPDATE ON public.borrows
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_and_sync_borrow_transition();
