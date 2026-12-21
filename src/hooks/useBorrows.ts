import { useState, useEffect, useCallback } from 'react'
import { useAuth } from './useAuth'
import {
  fetchMyBorrows,
  fetchMyLends,
  updateBorrowStatus,
  type EnrichedBorrowRequest,
} from '../services/borrowService'
import type { BorrowRequest } from '../types'

export function useBorrows() {
  const { user } = useAuth()
  const [myBorrows, setMyBorrows] = useState<EnrichedBorrowRequest[]>([])
  const [myLends, setMyLends] = useState<BorrowRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!user) {
      setMyBorrows([])
      setMyLends([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const [borrows, lends] = await Promise.all([
        fetchMyBorrows(user.id),
        fetchMyLends(user.id),
      ])
      setMyBorrows(borrows)
      setMyLends(lends)
    } catch (err) {
      console.error('[useBorrows] Failed to fetch borrow activity:', err)
      setError((err as Error).message || 'Failed to load borrowing activity.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadData()
  }, [loadData])

  const approveBorrow = async (borrowId: string, handoffNotes?: string) => {
    if (!user) return
    setActionLoadingId(borrowId)
    setError(null)
    try {
      await updateBorrowStatus({
        borrowId,
        newStatus: 'approved',
        actorRole: 'lender',
        handoffNotes,
      })
      await loadData()
    } catch (err) {
      const msg = (err as Error).message || 'Failed to approve borrow request.'
      setError(msg)
      throw new Error(msg)
    } finally {
      setActionLoadingId(null)
    }
  }

  const declineBorrow = async (borrowId: string) => {
    if (!user) return
    setActionLoadingId(borrowId)
    setError(null)
    try {
      await updateBorrowStatus({
        borrowId,
        newStatus: 'declined',
        actorRole: 'lender',
      })
      await loadData()
    } catch (err) {
      const msg = (err as Error).message || 'Failed to decline borrow request.'
      setError(msg)
      throw new Error(msg)
    } finally {
      setActionLoadingId(null)
    }
  }

  const cancelBorrow = async (borrowId: string) => {
    if (!user) return
    setActionLoadingId(borrowId)
    setError(null)
    try {
      await updateBorrowStatus({
        borrowId,
        newStatus: 'cancelled',
        actorRole: 'borrower',
      })
      await loadData()
    } catch (err) {
      const msg = (err as Error).message || 'Failed to cancel borrow request.'
      setError(msg)
      throw new Error(msg)
    } finally {
      setActionLoadingId(null)
    }
  }

  const markHandedOver = async (borrowId: string, role: 'lender' | 'borrower' = 'lender') => {
    if (!user) return
    setActionLoadingId(borrowId)
    setError(null)
    try {
      await updateBorrowStatus({
        borrowId,
        newStatus: 'active',
        actorRole: role,
      })
      await loadData()
    } catch (err) {
      const msg = (err as Error).message || 'Failed to mark gear as handed over.'
      setError(msg)
      throw new Error(msg)
    } finally {
      setActionLoadingId(null)
    }
  }

  const markReturned = async (borrowId: string, returnNotes?: string) => {
    if (!user) return
    setActionLoadingId(borrowId)
    setError(null)
    try {
      await updateBorrowStatus({
        borrowId,
        newStatus: 'returned',
        actorRole: 'lender',
        returnNotes,
      })
      await loadData()
    } catch (err) {
      const msg = (err as Error).message || 'Failed to confirm return.'
      setError(msg)
      throw new Error(msg)
    } finally {
      setActionLoadingId(null)
    }
  }

  return {
    myBorrows,
    myLends,
    loading,
    error,
    actionLoadingId,
    refetch: loadData,
    approveBorrow,
    declineBorrow,
    cancelBorrow,
    markHandedOver,
    markReturned,
  }
}
