import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { ChatMessage, ConversationSummary, UserProfile } from '../types'
import { createNotification } from './notificationService'

/**
 * Fetches all conversations that the current user belongs to.
 */
export async function fetchConversations(userId: string): Promise<ConversationSummary[]> {
  if (!isSupabaseConfigured || !userId) return []

  try {
    // 1. Fetch conversation memberships for this user
    const { data: myMemberships, error: memberErr } = await supabase
      .from('conversation_members')
      .select('conversation_id, last_read_at')
      .eq('user_id', userId)

    if (memberErr || !myMemberships || myMemberships.length === 0) {
      return []
    }

    const conversationIds = myMemberships.map((m) => m.conversation_id)

    // 2. Fetch conversation records with linked listing context
    const { data: convData, error: convErr } = await supabase
      .from('conversations')
      .select(`
        id,
        listing_id,
        borrow_id,
        last_message_preview,
        last_message_at,
        created_at,
        updated_at,
        listing:listings (
          id,
          title,
          category,
          daily_price,
          photo_urls,
          location_name
        )
      `)
      .in('id', conversationIds)

    if (convErr || !convData) {
      console.warn('[chatService] Error fetching conversations:', convErr?.message)
      return []
    }

    // 3. Fetch the other participant for each conversation
    const { data: otherMembers, error: otherErr } = await supabase
      .from('conversation_members')
      .select(`
        conversation_id,
        user_id,
        profile:profiles!user_id (
          id,
          display_name,
          legal_name,
          avatar_url,
          student_verification_status,
          neighborhood
        )
      `)
      .in('conversation_id', conversationIds)
      .neq('user_id', userId)

    if (otherErr) {
      console.warn('[chatService] Error fetching other members:', otherErr.message)
    }

    const otherMemberMap = new Map<string, UserProfile>()
    if (otherMembers) {
      for (const m of otherMembers as any[]) {
        if (m.profile) {
          otherMemberMap.set(m.conversation_id, m.profile as UserProfile)
        }
      }
    }

    // 4. Fetch unread counts for each conversation
    const { data: unreadMessages } = await supabase
      .from('messages')
      .select('id, conversation_id, created_at, is_read')
      .in('conversation_id', conversationIds)
      .neq('sender_id', userId)
      .eq('is_read', false)

    const unreadCountMap = new Map<string, number>()
    if (unreadMessages) {
      for (const msg of unreadMessages) {
        const current = unreadCountMap.get(msg.conversation_id) || 0
        unreadCountMap.set(msg.conversation_id, current + 1)
      }
    }

    // 5. Assemble and format summaries
    const summaries: ConversationSummary[] = convData.map((conv: any) => {
      const otherUser: UserProfile = otherMemberMap.get(conv.id) || {
        id: 'unknown',
        email: '',
        display_name: 'Campus Peer',
        legal_name: 'Student',
        student_verification_status: 'pending',
        created_at: conv.created_at || new Date().toISOString(),
      }

      return {
        id: conv.id,
        listing_id: conv.listing_id,
        listing: conv.listing || null,
        borrow_id: conv.borrow_id,
        other_user: otherUser,
        last_message_preview: conv.last_message_preview,
        last_message_at: conv.last_message_at,
        unread_count: unreadCountMap.get(conv.id) || 0,
        created_at: conv.created_at,
        updated_at: conv.updated_at,
      }
    })

    // Sort by last_message_at / updated_at descending
    summaries.sort((a, b) => {
      const timeA = new Date(a.last_message_at || a.updated_at || a.created_at).getTime()
      const timeB = new Date(b.last_message_at || b.updated_at || b.created_at).getTime()
      return timeB - timeA
    })

    return summaries
  } catch (err) {
    console.error('[chatService] fetchConversations exception:', err)
    return []
  }
}

/**
 * Fetches all messages for a specific conversation.
 */
export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  if (!isSupabaseConfigured || !conversationId) return []

  try {
    const { data, error } = await supabase
      .from('messages')
      .select(`
        id,
        conversation_id,
        sender_id,
        content,
        attachment_url,
        is_read,
        created_at,
        sender:profiles!sender_id (
          id,
          display_name,
          legal_name,
          avatar_url,
          student_verification_status
        )
      `)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })

    if (error) {
      console.warn('[chatService] Error fetching messages:', error.message)
      return []
    }

    return (data || []) as unknown as ChatMessage[]
  } catch (err) {
    console.error('[chatService] fetchMessages exception:', err)
    return []
  }
}

/**
 * Sends a new message in a conversation.
 */
export async function sendMessage(params: {
  conversationId: string
  senderId: string
  content: string
  attachmentUrl?: string | null
}): Promise<ChatMessage> {
  if (!isSupabaseConfigured) {
    throw new Error('Database is not configured.')
  }

  const cleanContent = params.content.trim()
  if (!cleanContent) {
    throw new Error('Message content cannot be empty.')
  }

  // 1. Insert message
  const { data: newMsg, error: msgError } = await supabase
    .from('messages')
    .insert({
      conversation_id: params.conversationId,
      sender_id: params.senderId,
      content: cleanContent,
      attachment_url: params.attachmentUrl || null,
      is_read: false,
    })
    .select(`
      id,
      conversation_id,
      sender_id,
      content,
      attachment_url,
      is_read,
      created_at,
      sender:profiles!sender_id (
        id,
        display_name,
        legal_name,
        avatar_url,
        student_verification_status
      )
    `)
    .single()

  if (msgError || !newMsg) {
    console.error('[chatService] Send message error:', msgError)
    throw new Error(msgError?.message || 'Failed to send message.')
  }

  // 2. Update conversation preview metadata
  const nowIso = new Date().toISOString()
  try {
    await supabase
      .from('conversations')
      .update({
        last_message_preview: cleanContent.slice(0, 100),
        last_message_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', params.conversationId)
  } catch (convErr) {
    console.warn('[chatService] Note updating conversation preview:', convErr)
  }

  // 3. Update sender's last_read_at
  try {
    await supabase
      .from('conversation_members')
      .update({ last_read_at: nowIso })
      .eq('conversation_id', params.conversationId)
      .eq('user_id', params.senderId)
  } catch (memberErr) {
    console.warn('[chatService] Note updating member read state:', memberErr)
  }

  // 4. Notify recipient(s)
  try {
    const { data: members } = await supabase
      .from('conversation_members')
      .select('user_id')
      .eq('conversation_id', params.conversationId)
      .neq('user_id', params.senderId)

    if (members) {
      for (const m of members) {
        createNotification({
          userId: m.user_id,
          actorId: params.senderId,
          type: 'chat_message',
          title: 'New Message',
          message: cleanContent.slice(0, 60),
          linkUrl: `/messages/${params.conversationId}`,
        })
      }
    }
  } catch (notifErr) {
    console.warn('[chatService] Notification note:', notifErr)
  }

  return newMsg as unknown as ChatMessage
}

/**
 * Marks all incoming messages in a conversation as read by the current user.
 */
export async function markConversationAsRead(
  conversationId: string,
  userId: string
): Promise<void> {
  if (!isSupabaseConfigured || !conversationId || !userId) return

  const nowIso = new Date().toISOString()

  // 1. Update user's last_read_at timestamp in conversation_members
  try {
    await supabase
      .from('conversation_members')
      .update({ last_read_at: nowIso })
      .eq('conversation_id', conversationId)
      .eq('user_id', userId)
  } catch (err) {
    console.warn('[chatService] markConversationAsRead member error:', err)
  }

  // 2. Update messages is_read flag for messages sent by the other party
  try {
    await supabase
      .from('messages')
      .update({ is_read: true })
      .eq('conversation_id', conversationId)
      .neq('sender_id', userId)
      .eq('is_read', false)
  } catch (err) {
    console.warn('[chatService] markConversationAsRead messages error:', err)
  }
}

/**
 * Finds an existing conversation between two users (optionally matching a listing or borrow),
 * or creates a new one safely. Prevents duplicate conversation threads.
 */
export async function getOrCreateConversation(params: {
  currentUserId: string
  participantId: string
  listingId?: string | null
  borrowId?: string | null
  initialMessage?: string
}): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new Error('Database is not configured.')
  }

  if (params.currentUserId === params.participantId) {
    throw new Error('You cannot start a conversation with yourself.')
  }

  // 1. Find all conversations for current user
  const { data: myMemberships } = await supabase
    .from('conversation_members')
    .select('conversation_id')
    .eq('user_id', params.currentUserId)

  if (myMemberships && myMemberships.length > 0) {
    const myConvIds = myMemberships.map((m) => m.conversation_id)

    // Check if the other participant is also in any of these conversations
    const { data: sharedMemberships } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .in('conversation_id', myConvIds)
      .eq('user_id', params.participantId)

    if (sharedMemberships && sharedMemberships.length > 0) {
      const sharedConvIds = sharedMemberships.map((m) => m.conversation_id)

      // If a borrowId was specified, look for an exact borrow thread match
      if (params.borrowId) {
        const { data: matchingBorrowConv } = await supabase
          .from('conversations')
          .select('id')
          .in('id', sharedConvIds)
          .eq('borrow_id', params.borrowId)
          .limit(1)
          .maybeSingle()

        if (matchingBorrowConv?.id) {
          return matchingBorrowConv.id
        }
      }

      // If a listingId was specified, look for an exact listing thread match
      if (params.listingId) {
        const { data: matchingListingConv } = await supabase
          .from('conversations')
          .select('id')
          .in('id', sharedConvIds)
          .eq('listing_id', params.listingId)
          .limit(1)
          .maybeSingle()

        if (matchingListingConv?.id) {
          return matchingListingConv.id
        }
      }

      // Otherwise reuse the existing direct conversation
      return sharedConvIds[0]
    }
  }

  // 2. No existing conversation found — create a new one
  // Generate UUID upfront to avoid PostgREST .select('id') RLS evaluation before members exist
  const convId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0
          const v = c === 'x' ? r : (r & 0x3) | 0x8
          return v.toString(16)
        })

  const preview = params.initialMessage?.trim() || 'Started a conversation'
  const nowIso = new Date().toISOString()

  console.log('[chatService] Creating conversation with explicit ID:', convId)

  // Insert conversation without .select('id') so RLS SELECT policy does not block insertion
  const { error: createError } = await supabase
    .from('conversations')
    .insert({
      id: convId,
      listing_id: params.listingId || null,
      borrow_id: params.borrowId || null,
      last_message_preview: preview,
      last_message_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
    })

  if (createError) {
    console.error('[chatService] Error creating conversation:', createError)
    throw new Error(createError.message || 'Failed to create conversation.')
  }

  // 3. Add creator first (satisfies auth.uid() = user_id on conversation_members INSERT)
  const { error: creatorErr } = await supabase.from('conversation_members').insert({
    conversation_id: convId,
    user_id: params.currentUserId,
    joined_at: nowIso,
    last_read_at: nowIso,
  })

  if (creatorErr) {
    console.error('[chatService] Error adding creator member:', creatorErr)
    throw new Error(creatorErr.message || 'Failed to add conversation creator.')
  }

  // 4. Add peer member (satisfies EXISTS in conversation_members for auth.uid() on conversation_members INSERT)
  const { error: peerErr } = await supabase.from('conversation_members').insert({
    conversation_id: convId,
    user_id: params.participantId,
    joined_at: nowIso,
  })

  if (peerErr) {
    console.error('[chatService] Error adding peer member:', peerErr)
    throw new Error(peerErr.message || 'Failed to add conversation participant.')
  }

  // 5. If initial message was supplied, insert it
  if (params.initialMessage?.trim()) {
    try {
      await supabase.from('messages').insert({
        conversation_id: convId,
        sender_id: params.currentUserId,
        content: params.initialMessage.trim(),
        is_read: false,
        created_at: nowIso,
      })
    } catch (msgErr) {
      console.warn('[chatService] Note inserting initial message:', msgErr)
    }
  }

  return convId
}
