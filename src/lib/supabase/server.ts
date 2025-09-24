// Server Client for Supabase (for Server Components and API Routes)
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database.types';

export function createClient() {
  const cookieStore = cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, {
                ...options,
                // Ensure secure settings for production
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                httpOnly: false, // Allow JavaScript access for auth tokens
              });
            });
          } catch (error) {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
            console.warn('Failed to set cookies in Server Component:', error);
          }
        },
      },
    }
  );
}

// Service role client for admin operations (bypasses RLS)
export function createServiceRoleClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable');
  }

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return [];
        },
        setAll() {
          // No cookies for service role client
        },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

// Helper function to get current user with error handling
export async function getCurrentUser() {
  const supabase = createClient();

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error('Error fetching user:', error.message);
      return null;
    }

    return user;
  } catch (error) {
    console.error('Unexpected error fetching user:', error);
    return null;
  }
}

// Helper function to get user profile with role
export async function getUserProfile() {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const supabase = createClient();

  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error('Error fetching profile:', error.message);
      return null;
    }

    return profile;
  } catch (error) {
    console.error('Unexpected error fetching profile:', error);
    return null;
  }
}

// Helper function to check if user has specific role
export async function hasRole(requiredRole: Database['public']['Enums']['user_role']) {
  const profile = await getUserProfile();
  return profile?.role === requiredRole;
}

// Helper function to check if user is admin
export async function isAdmin() {
  return await hasRole('ADMIN');
}

// Helper function to check if user is staff
export async function isStaff() {
  const profile = await getUserProfile();
  return profile?.role === 'STAFF' || profile?.role === 'ADMIN';
}

// Helper function for protected API routes
export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }
  return user;
}

// Helper function for admin-only operations
export async function requireAdmin() {
  const user = await requireAuth();
  const profile = await getUserProfile();

  if (profile?.role !== 'ADMIN') {
    throw new Error('Admin access required');
  }

  return { user, profile };
}

// Helper function for staff operations
export async function requireStaff() {
  const user = await requireAuth();
  const profile = await getUserProfile();

  if (!profile || !['STAFF', 'ADMIN'].includes(profile.role)) {
    throw new Error('Staff access required');
  }

  return { user, profile };
}