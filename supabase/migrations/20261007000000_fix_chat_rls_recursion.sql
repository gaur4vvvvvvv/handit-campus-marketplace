-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261007000000_fix_chat_rls_recursion.sql
-- FIX CHAT RLS INFINITE RECURSION VIA SECURITY DEFINER HELPERS
-- ==============================================================================

-- 1. SECURITY DEFINER HELPER: Check membership without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conversation_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members
    WHERE conversation_id = p_conversation_id
      AND user_id = p_user_id
  );
$$;

-- 2. SECURITY DEFINER HELPER: Validate member insertion
-- Creator can add themselves to a brand new conversation (0 members).
-- Existing members can add peer participants.
CREATE OR REPLACE FUNCTION public.can_insert_conversation_member(p_conversation_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    -- Case 1: When conversation has no members yet, caller can only add themselves
    WHEN NOT EXISTS (
      SELECT 1 FROM public.conversation_members WHERE conversation_id = p_conversation_id
    ) THEN (auth.uid() = p_user_id)
    -- Case 2: When conversation already has members, only existing members can add peers
    ELSE (
      EXISTS (
        SELECT 1 FROM public.conversation_members
        WHERE conversation_id = p_conversation_id
          AND user_id = auth.uid()
      )
    )
  END;
$$;

-- Lock down execute permissions
REVOKE EXECUTE ON FUNCTION public.is_conversation_member(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(UUID, UUID) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.can_insert_conversation_member(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_insert_conversation_member(UUID, UUID) TO authenticated, service_role;


-- 3. ENSURE TABLE-LEVEL GRANTS
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversation_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.messages TO authenticated;


-- 4. CONVERSATIONS POLICIES (Non-recursive)
DROP POLICY IF EXISTS "Users can view conversations they belong to" ON public.conversations;
DROP POLICY IF EXISTS "Users can view conversations they are member of" ON public.conversations;
CREATE POLICY "Users can view conversations they are member of"
  ON public.conversations
  FOR SELECT
  TO authenticated
  USING (
    public.is_conversation_member(id, auth.uid())
  );

DROP POLICY IF EXISTS "Authenticated users can create conversations" ON public.conversations;
CREATE POLICY "Authenticated users can create conversations"
  ON public.conversations
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Conversation members can update conversation metadata" ON public.conversations;
CREATE POLICY "Conversation members can update conversation metadata"
  ON public.conversations
  FOR UPDATE
  TO authenticated
  USING (
    public.is_conversation_member(id, auth.uid())
  )
  WITH CHECK (
    public.is_conversation_member(id, auth.uid())
  );


-- 5. CONVERSATION_MEMBERS POLICIES (Non-recursive)
DROP POLICY IF EXISTS "Members can view participants of their conversations" ON public.conversation_members;
DROP POLICY IF EXISTS "Users can view members of their conversations" ON public.conversation_members;
CREATE POLICY "Members can view participants of their conversations"
  ON public.conversation_members
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_conversation_member(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "Users can add members to conversation" ON public.conversation_members;
CREATE POLICY "Users can add members to conversation"
  ON public.conversation_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_insert_conversation_member(conversation_id, user_id)
  );

DROP POLICY IF EXISTS "Users can update their own conversation membership" ON public.conversation_members;
CREATE POLICY "Users can update their own conversation membership"
  ON public.conversation_members
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- 6. MESSAGES POLICIES (Non-recursive)
DROP POLICY IF EXISTS "Conversation members can read messages" ON public.messages;
CREATE POLICY "Conversation members can read messages"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (
    public.is_conversation_member(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "Conversation members can send messages" ON public.messages;
CREATE POLICY "Conversation members can send messages"
  ON public.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

DROP POLICY IF EXISTS "Conversation members can update message read status" ON public.messages;
CREATE POLICY "Conversation members can update message read status"
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (
    public.is_conversation_member(conversation_id, auth.uid())
  )
  WITH CHECK (
    public.is_conversation_member(conversation_id, auth.uid())
  );


-- 7. REALTIME PUBLICATION VERIFICATION
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
  END IF;
END $$;
