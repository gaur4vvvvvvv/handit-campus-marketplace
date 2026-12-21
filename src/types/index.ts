// Verification Status
export type VerificationStatus = 'pending' | 'verified' | 'rejected'

// Core User Profile
export interface UserProfile {
  id: string
  email: string
  legal_name?: string | null
  display_name?: string | null
  date_of_birth?: string | null // YYYY-MM-DD
  student_verification_status: VerificationStatus
  student_id_storage_path?: string | null
  student_id_submitted_at?: string | null
  student_verified_at?: string | null
  avatar_url?: string | null
  bio?: string | null
  neighborhood?: string | null
  rating_average?: number
  rating_count?: number
  items_lent_count?: number
  items_borrowed_count?: number
  created_at: string
  updated_at?: string
  // Backwards compatibility aliases
  verification_status?: VerificationStatus
  rating?: number
  review_count?: number
}

// Item Category
export type ItemCategory = 
  | 'Books'
  | 'Electronics'
  | 'Formal Wear'
  | 'Sports'
  | 'Art'
  | 'Tools'
  | 'Instruments'
  | 'Other'

// Item Condition
export type ItemCondition = 'Like New' | 'Excellent' | 'Good' | 'Fair'

// Listing
export interface Listing {
  id: string
  title: string
  description: string
  category: ItemCategory
  condition: ItemCondition
  daily_price: number
  replacement_value?: number
  security_deposit_amount?: number
  location_name: string
  latitude?: number // Approximate public latitude
  longitude?: number // Approximate public longitude
  approximate_latitude?: number
  approximate_longitude?: number
  max_radius_km: number
  photo_urls: string[]
  owner_id: string
  owner?: UserProfile
  is_available: boolean
  specs?: Record<string, string>
  included_accessories?: string[]
  handoff_preference?: 'door_lobby' | 'public_meetup' | 'hostel_gate' | 'custom_agreed'
  status?: 'active' | 'paused' | 'archived' | 'borrowed'
  created_at: string
}

// Private Listing Location (Restricted to Owner and Approved Borrowers)
export interface ListingPrivateLocation {
  id: string
  listing_id: string
  owner_id: string
  exact_latitude: number
  exact_longitude: number
  exact_address?: string | null
  pickup_notes?: string | null
  created_at: string
  updated_at?: string
}

// Core Borrow State Machine (Canonical PostgreSQL Database Values)
export type BorrowStatus = 
  | 'requested'
  | 'approved'
  | 'declined'
  | 'active'
  | 'returned'
  | 'cancelled'

// Display Label Mapping for UI presentation
export const BORROW_STATUS_LABELS: Record<BorrowStatus, string> = {
  requested: 'Pending Approval',
  approved: 'Approved',
  declined: 'Declined',
  active: 'Active Loan',
  returned: 'Returned',
  cancelled: 'Cancelled',
}

export interface BorrowRequest {
  id: string
  listing_id: string
  listing?: Listing
  borrower_id: string
  borrower?: UserProfile
  lender_id: string
  lender?: UserProfile
  start_date: string // YYYY-MM-DD
  end_date: string // YYYY-MM-DD
  status: BorrowStatus
  total_price: number
  created_at: string
  requested_at?: string
  approved_at?: string | null
  declined_at?: string | null
  borrowed_at?: string | null
  returned_at?: string | null
  cancelled_at?: string | null
  borrower_note?: string | null
  handoff_location_notes?: string | null
  condition_pickup_notes?: string | null
  condition_return_notes?: string | null
  handoff_confirmed_at?: string
  return_confirmed_at?: string
  // Future fields placeholders:
  // payment_id?: string
  // deposit_amount?: number
  // qr_handoff_code?: string
}

// Two-way Review
export interface Review {
  id: string
  borrow_id: string
  reviewer_id: string
  reviewer?: UserProfile
  reviewee_id: string
  reviewee?: UserProfile
  rating: number // 1 to 5
  comment: string
  role?: 'borrower_to_lender' | 'lender_to_borrower'
  created_at: string
}

// Messaging
export interface ChatMessage {
  id: string
  conversation_id: string
  sender_id: string
  sender?: UserProfile
  content: string
  attachment_url?: string | null
  is_read: boolean
  created_at: string
}

// Backwards-compatibility alias
export type Message = ChatMessage

export interface ConversationSummary {
  id: string
  listing_id?: string | null
  listing?: Listing | null
  borrow_id?: string | null
  other_user: UserProfile
  last_message_preview?: string | null
  last_message_at?: string | null
  unread_count: number
  created_at: string
  updated_at: string
}

// Backwards-compatibility alias
export type Conversation = ConversationSummary

// Notification Types
export type NotificationType =
  | 'borrow_request'
  | 'borrow_approved'
  | 'borrow_declined'
  | 'borrow_active'
  | 'borrow_returned'
  | 'review_received'
  | 'chat_message'

export interface AppNotification {
  id: string
  user_id: string
  actor_id?: string | null
  actor?: UserProfile
  type: NotificationType
  title: string
  message: string
  link_url?: string | null
  is_read: boolean
  created_at: string
}

// Wishlist Types
export interface Wishlist {
  id: string
  user_id: string
  name: string
  description?: string | null
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface WishlistItem {
  id: string
  wishlist_id: string
  listing_id: string
  listing?: Listing
  added_at: string
}

