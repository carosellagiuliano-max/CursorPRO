// Middleware Client for Supabase
import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import type { Database } from '@/types/database.types';

export async function updateSession(request: NextRequest) {
  // Create an unmodified response
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, {
              ...options,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax',
            });
          });
        },
      },
    }
  );

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Get user profile with role
  let profile = null;
  if (user) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      profile = data;
    } catch (error) {
      console.error('Error fetching profile in middleware:', error);
    }
  }

  const url = request.nextUrl;
  const pathname = url.pathname;

  // Define protected routes
  const protectedRoutes = {
    public: ['/'],
    auth: ['/auth'],
    customer: ['/portal', '/booking'],
    staff: ['/staff'],
    admin: ['/admin'],
  };

  // Check if the current path requires authentication
  const isPublicRoute = pathname === '/' ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.');

  const isAuthRoute = pathname.startsWith('/auth');
  const isPortalRoute = pathname.startsWith('/portal');
  const isStaffRoute = pathname.startsWith('/staff');
  const isAdminRoute = pathname.startsWith('/admin');
  const isBookingRoute = pathname.startsWith('/booking');

  // If user is not authenticated
  if (!user) {
    // Redirect to login if trying to access protected routes
    if (isPortalRoute || isStaffRoute || isAdminRoute) {
      const redirectUrl = new URL('/auth/login', request.url);
      redirectUrl.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(redirectUrl);
    }

    // For booking routes, allow access but they'll need to register/login during checkout
    if (isBookingRoute) {
      return supabaseResponse;
    }

    // Allow access to public routes
    return supabaseResponse;
  }

  // If user is authenticated but tries to access auth routes, redirect to appropriate dashboard
  if (isAuthRoute && user) {
    let redirectPath = '/portal';

    if (profile?.role === 'ADMIN') {
      redirectPath = '/admin';
    } else if (profile?.role === 'STAFF') {
      redirectPath = '/staff';
    }

    return NextResponse.redirect(new URL(redirectPath, request.url));
  }

  // Role-based access control
  if (profile) {
    // Admin can access everything
    if (profile.role === 'ADMIN') {
      return supabaseResponse;
    }

    // Staff can access staff and portal routes
    if (profile.role === 'STAFF') {
      if (isAdminRoute) {
        return NextResponse.redirect(new URL('/staff', request.url));
      }
      return supabaseResponse;
    }

    // Customer can access portal and booking routes
    if (profile.role === 'CUSTOMER') {
      if (isAdminRoute || isStaffRoute) {
        return NextResponse.redirect(new URL('/portal', request.url));
      }
      return supabaseResponse;
    }
  }

  // Default: allow access to public routes
  if (isPublicRoute) {
    return supabaseResponse;
  }

  // If we get here, something went wrong - redirect to home
  return NextResponse.redirect(new URL('/', request.url));
}

// Helper function to create middleware client
export function createClient(request: NextRequest) {
  // Create an unmodified response
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, {
              ...options,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax',
            });
          });
        },
      },
    }
  );

  return { supabase, response: supabaseResponse };
}