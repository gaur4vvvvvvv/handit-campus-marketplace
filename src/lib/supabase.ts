import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''

/**
 * Checks whether legitimate, non-placeholder Supabase configuration exists in the current environment.
 */
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== 'https://your-project-id.supabase.co' &&
  supabaseAnonKey !== 'your-supabase-anon-public-key' &&
  !supabaseUrl.includes('placeholder')
)

if (!isSupabaseConfigured && import.meta.env.DEV) {
  console.warn(
    '[Handit] Supabase environment variables are missing or set to placeholder defaults.\n' +
    'To connect real authentication and database features, set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.'
  )
}

// Fallback dummy URL and anon key to prevent createClient throwing during build or initial preview
const safeUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder-project.supabase.co'
const safeKey = isSupabaseConfigured ? supabaseAnonKey : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder'

export const supabase = createClient<Database>(safeUrl, safeKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
})
