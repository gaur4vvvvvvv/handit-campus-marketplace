export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          legal_name: string | null
          display_name: string | null
          date_of_birth: string | null
          student_verification_status: 'pending' | 'verified' | 'rejected'
          student_id_storage_path: string | null
          student_id_submitted_at: string | null
          student_verified_at: string | null
          avatar_url: string | null
          bio: string | null
          neighborhood: string | null
          rating_average: number
          rating_count: number
          items_lent_count: number
          items_borrowed_count: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          legal_name?: string | null
          display_name?: string | null
          date_of_birth?: string | null
          student_verification_status?: 'pending' | 'verified' | 'rejected'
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
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          legal_name?: string | null
          display_name?: string | null
          date_of_birth?: string | null
          student_verification_status?: 'pending' | 'verified' | 'rejected'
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
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      listings: {
        Row: {
          id: string
          owner_id: string
          title: string
          description: string
          category: 'Books' | 'Electronics' | 'Formal Wear' | 'Sports' | 'Art' | 'Tools' | 'Instruments' | 'Other'
          condition: 'Like New' | 'Excellent' | 'Good' | 'Fair'
          daily_price: number
          replacement_value: number | null
          security_deposit_amount: number
          location_name: string
          latitude: number | null
          longitude: number | null
          approximate_latitude?: number | null
          approximate_longitude?: number | null
          max_radius_km: number
          photo_urls: string[]
          specs: Json
          included_accessories: string[]
          handoff_preference: 'public_meetup' | 'hostel_gate' | 'custom_agreed'
          status: 'active' | 'paused' | 'archived' | 'borrowed'
          is_available: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          title: string
          description: string
          category: 'Books' | 'Electronics' | 'Formal Wear' | 'Sports' | 'Art' | 'Tools' | 'Instruments' | 'Other'
          condition: 'Like New' | 'Excellent' | 'Good' | 'Fair'
          daily_price: number
          replacement_value?: number | null
          security_deposit_amount?: number
          location_name: string
          latitude?: number | null
          longitude?: number | null
          approximate_latitude?: number | null
          approximate_longitude?: number | null
          max_radius_km?: number
          photo_urls?: string[]
          specs?: Json
          included_accessories?: string[]
          handoff_preference?: 'public_meetup' | 'hostel_gate' | 'custom_agreed'
          status?: 'active' | 'paused' | 'archived' | 'borrowed'
          is_available?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          title?: string
          description?: string
          category?: 'Books' | 'Electronics' | 'Formal Wear' | 'Sports' | 'Art' | 'Tools' | 'Instruments' | 'Other'
          condition?: 'Like New' | 'Excellent' | 'Good' | 'Fair'
          daily_price?: number
          replacement_value?: number | null
          security_deposit_amount?: number
          location_name?: string
          latitude?: number | null
          longitude?: number | null
          approximate_latitude?: number | null
          approximate_longitude?: number | null
          max_radius_km?: number
          photo_urls?: string[]
          specs?: Json
          included_accessories?: string[]
          handoff_preference?: 'public_meetup' | 'hostel_gate' | 'custom_agreed'
          status?: 'active' | 'paused' | 'archived' | 'borrowed'
          is_available?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      borrows: {
        Row: {
          id: string
          listing_id: string
          borrower_id: string
          lender_id: string
          start_date: string
          end_date: string
          total_price: number
          status: 'requested' | 'approved' | 'declined' | 'active' | 'returned' | 'cancelled'
          requested_at: string
          approved_at: string | null
          declined_at: string | null
          borrowed_at: string | null
          returned_at: string | null
          cancelled_at: string | null
          borrower_note: string | null
          handoff_location_notes: string | null
          condition_pickup_notes: string | null
          condition_return_notes: string | null
          payment_id: string | null
          payment_status: string | null
          security_deposit_status: string | null
          handoff_qr_hash: string | null
          return_qr_hash: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          listing_id: string
          borrower_id: string
          lender_id: string
          start_date: string
          end_date: string
          total_price: number
          status?: 'requested' | 'approved' | 'declined' | 'active' | 'returned' | 'cancelled'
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
          payment_id?: string | null
          payment_status?: string | null
          security_deposit_status?: string | null
          handoff_qr_hash?: string | null
          return_qr_hash?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          listing_id?: string
          borrower_id?: string
          lender_id?: string
          start_date?: string
          end_date?: string
          total_price?: number
          status?: 'requested' | 'approved' | 'declined' | 'active' | 'returned' | 'cancelled'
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
          payment_id?: string | null
          payment_status?: string | null
          security_deposit_status?: string | null
          handoff_qr_hash?: string | null
          return_qr_hash?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          id: string
          listing_id: string | null
          borrow_id: string | null
          last_message_preview: string | null
          last_message_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          listing_id?: string | null
          borrow_id?: string | null
          last_message_preview?: string | null
          last_message_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          listing_id?: string | null
          borrow_id?: string | null
          last_message_preview?: string | null
          last_message_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversation_members: {
        Row: {
          id: string
          conversation_id: string
          user_id: string
          joined_at: string
          last_read_at: string | null
        }
        Insert: {
          id?: string
          conversation_id: string
          user_id: string
          joined_at?: string
          last_read_at?: string | null
        }
        Update: {
          id?: string
          conversation_id?: string
          user_id?: string
          joined_at?: string
          last_read_at?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string
          content: string
          attachment_url: string | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          sender_id: string
          content: string
          attachment_url?: string | null
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          conversation_id?: string
          sender_id?: string
          content?: string
          attachment_url?: string | null
          is_read?: boolean
          created_at?: string
        }
        Relationships: []
      }
      wishlists: {
        Row: {
          id: string
          user_id: string
          name: string
          description: string | null
          is_default: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          description?: string | null
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          description?: string | null
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      wishlist_items: {
        Row: {
          id: string
          wishlist_id: string
          listing_id: string
          added_at: string
        }
        Insert: {
          id?: string
          wishlist_id: string
          listing_id: string
          added_at?: string
        }
        Update: {
          id?: string
          wishlist_id?: string
          listing_id?: string
          added_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          id: string
          borrow_id: string
          reviewer_id: string
          reviewee_id: string
          rating: number
          comment: string
          role: 'borrower_to_lender' | 'lender_to_borrower'
          created_at: string
        }
        Insert: {
          id?: string
          borrow_id: string
          reviewer_id: string
          reviewee_id: string
          rating: number
          comment: string
          role: 'borrower_to_lender' | 'lender_to_borrower'
          created_at?: string
        }
        Update: {
          id?: string
          borrow_id?: string
          reviewer_id?: string
          reviewee_id?: string
          rating?: number
          comment?: string
          role?: 'borrower_to_lender' | 'lender_to_borrower'
          created_at?: string
        }
        Relationships: []
      }
      listing_private_locations: {
        Row: {
          id: string
          listing_id: string
          owner_id: string
          exact_latitude: number
          exact_longitude: number
          exact_address: string | null
          pickup_notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          listing_id: string
          owner_id: string
          exact_latitude: number
          exact_longitude: number
          exact_address?: string | null
          pickup_notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          listing_id?: string
          owner_id?: string
          exact_latitude?: number
          exact_longitude?: number
          exact_address?: string | null
          pickup_notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_private_locations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "listings"
            referencedColumns: ["id"]
          }
        ]
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          actor_id: string | null
          type: 'borrow_request' | 'borrow_approved' | 'borrow_declined' | 'borrow_active' | 'borrow_returned' | 'review_received'
          title: string
          message: string
          link_url: string | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          actor_id?: string | null
          type: 'borrow_request' | 'borrow_approved' | 'borrow_declined' | 'borrow_active' | 'borrow_returned' | 'review_received'
          title: string
          message: string
          link_url?: string | null
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          actor_id?: string | null
          type?: 'borrow_request' | 'borrow_approved' | 'borrow_declined' | 'borrow_active' | 'borrow_returned' | 'review_received'
          title?: string
          message?: string
          link_url?: string | null
          is_read?: boolean
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_listing_with_private_location: {
        Args: {
          p_title: string
          p_description: string
          p_category: string
          p_condition: string
          p_daily_price: number
          p_replacement_value: number | null
          p_security_deposit_amount: number
          p_location_name: string
          p_exact_latitude: number
          p_exact_longitude: number
          p_exact_address: string | null
          p_pickup_notes: string | null
          p_max_radius_km: number
          p_photo_urls: string[]
          p_specs: Json
          p_included_accessories: string[]
          p_handoff_preference: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
