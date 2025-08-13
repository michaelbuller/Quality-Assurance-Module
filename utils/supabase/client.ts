import { createClient } from '@supabase/supabase-js'
import { Database } from './database.types'

// Supabase client configuration
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Create a single supabase client for interacting with your database
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
})

// Helper function to get authenticated user
export const getUser = async () => {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error) {
    console.error('Error fetching user:', error)
    return null
  }
  return user
}

// Helper function to check if user is authenticated
export const isAuthenticated = async () => {
  const user = await getUser()
  return !!user
}

// Helper function to get user profile with role
export const getUserProfile = async () => {
  const user = await getUser()
  if (!user) return null

  const { data: profile, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (error) {
    console.error('Error fetching user profile:', error)
    return null
  }

  return profile
}

// Helper function to check if user has specific role
export const hasRole = async (role: string) => {
  const profile = await getUserProfile()
  return profile?.role === role
}

// Helper function to check if user has admin role
export const isAdmin = async () => {
  return await hasRole('admin')
}

// Helper function to check if user has lead role
export const isLead = async () => {
  return await hasRole('lead')
}