import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from './useAuth'
import type { ChatMessage, ConversationSummary } from '../types'
import {
  fetchConversations,
  fetchMessages,
  sendMessage,
  markConversationAsRead,
} from '../services/chatService'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export function useChat(activeConversationId?: string) {
  const { user } = useAuth()
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [loadingConversations, setLoadingConversations] = useState(false)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)

  // 1. Load Conversations List
  const loadConversations = useCallback(async () => {
    if (!user) {
      setConversations([])
      return
    }

    setLoadingConversations(true)
    try {
      const data = await fetchConversations(user.id)
      setConversations(data)
    } catch (err) {
      console.warn('[useChat] Error loading conversations:', err)
    } finally {
      setLoadingConversations(false)
    }
  }, [user])

  // Initial load & conversation list realtime channel
  useEffect(() => {
    loadConversations()

    if (!user || !isSupabaseConfigured) return

    // Realtime channel for conversation updates
    const convChannel = supabase
      .channel(`realtime-convs-user-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => {
          loadConversations()
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => {
          loadConversations()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(convChannel)
    }
  }, [user, loadConversations])

  // 2. Load Messages for Active Conversation
  const loadMessages = useCallback(async () => {
    if (!activeConversationId) {
      setMessages([])
      return
    }

    setLoadingMessages(true)
    try {
      const data = await fetchMessages(activeConversationId)
      setMessages(data)

      // Mark as read
      if (user) {
        await markConversationAsRead(activeConversationId, user.id)
        // Optimistically clear unread on the conversation item
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversationId ? { ...c, unread_count: 0 } : c
          )
        )
      }
    } catch (err) {
      console.warn('[useChat] Error loading messages:', err)
    } finally {
      setLoadingMessages(false)
    }
  }, [activeConversationId, user])

  // Realtime subscription for active conversation messages
  const activeConvIdRef = useRef(activeConversationId)
  activeConvIdRef.current = activeConversationId

  useEffect(() => {
    if (!activeConversationId) return

    loadMessages()

    if (!isSupabaseConfigured) return

    // Dedicated Realtime channel for this specific conversation's messages
    const channelName = `realtime-messages-${activeConversationId}`
    const msgChannel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConversationId}`,
        },
        async (payload) => {
          const newMsg = payload.new as any

          // Fetch sender profile if needed or append message
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [
              ...prev,
              {
                id: newMsg.id,
                conversation_id: newMsg.conversation_id,
                sender_id: newMsg.sender_id,
                content: newMsg.content,
                attachment_url: newMsg.attachment_url,
                is_read: newMsg.is_read ?? false,
                created_at: newMsg.created_at,
              },
            ]
          })

          // If incoming message from other user, mark as read immediately since user is actively in conversation
          if (user && newMsg.sender_id !== user.id) {
            await markConversationAsRead(activeConversationId, user.id)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(msgChannel)
    }
  }, [activeConversationId, loadMessages, user])

  // 3. Send message action
  const sendChatMessage = useCallback(
    async (content: string) => {
      if (!user || !activeConversationId || !content.trim()) return

      setSending(true)
      try {
        const optimisticMsg: ChatMessage = {
          id: `temp-${Date.now()}`,
          conversation_id: activeConversationId,
          sender_id: user.id,
          content: content.trim(),
          is_read: false,
          created_at: new Date().toISOString(),
        }

        // Optimistic update
        setMessages((prev) => [...prev, optimisticMsg])

        const created = await sendMessage({
          conversationId: activeConversationId,
          senderId: user.id,
          content: content.trim(),
        })

        // Replace temp optimistic message with real message
        setMessages((prev) =>
          prev.map((m) => (m.id === optimisticMsg.id ? created : m))
        )

        // Update preview in conversation list
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversationId
              ? {
                  ...c,
                  last_message_preview: content.trim().slice(0, 80),
                  last_message_at: created.created_at,
                }
              : c
          )
        )
      } catch (err) {
        console.error('[useChat] Error sending message:', err)
        // Rollback optimistic message if error
        setMessages((prev) => prev.filter((m) => !m.id.startsWith('temp-')))
        throw err
      } finally {
        setSending(false)
      }
    },
    [user, activeConversationId]
  )

  const activeConversation = conversations.find(
    (c) => c.id === activeConversationId
  ) || null

  return {
    conversations,
    loadingConversations,
    refetchConversations: loadConversations,
    messages,
    loadingMessages,
    activeConversation,
    sendChatMessage,
    sending,
    refetchMessages: loadMessages,
  }
}
