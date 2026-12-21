-- ==============================================================================
-- Handit Peer-to-Peer College Gear Sharing Marketplace
-- Migration: 20261006000002_chat_realtime_and_policies.sql
-- REAL-TIME CHAT POLICIES, MEMBERSHIP SAFEGUARDS & REALTIME PUBLICATION
-- ==============================================================================

-- 1. Table-level privileges for authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.conversation_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.messages TO authenticated;

-- 2. Conversations UPDATE policy (members can update last_message metadata)
DROP POLICY IF EXISTS "Conversation members can update conversation metadata" ON public.conversations;
CREATE POLICY "Conversation members can update conversation metadata"
  ON public.conversations
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = conversations.id
        AND cm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = conversations.id
        AND cm.user_id = auth.uid()
    )
  );

-- 3. Conversation Members UPDATE policy (users can update their own last_read_at)
DROP POLICY IF EXISTS "Users can update their own conversation membership" ON public.conversation_members;
CREATE POLICY "Users can update their own conversation membership"
  ON public.conversation_members
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Messages UPDATE policy (members can mark incoming messages as read)
DROP POLICY IF EXISTS "Conversation members can update message read status" ON public.messages;
CREATE POLICY "Conversation members can update message read status"
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = messages.conversation_id
        AND cm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = messages.conversation_id
        AND cm.user_id = auth.uid()
    )
  );

-- 5. Enable Realtime publication for messages and conversations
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
