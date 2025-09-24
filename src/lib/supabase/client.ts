// Browser Client for Supabase
import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database.types';

// Create a single supabase client for interacting with your database
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return document.cookie.split('; ').map(cookie => {
            const [name, value] = cookie.split('=');
            return {
              name,
              value: decodeURIComponent(value || ''),
              domain: window.location.hostname,
              path: '/',
              sameSite: 'lax' as const
            };
          });
        },
        setAll(cookies) {
          cookies.forEach(({ name, value, ...options }) => {
            const expires = options.maxAge
              ? `; expires=${new Date(Date.now() + options.maxAge * 1000).toUTCString()}`
              : '';

            const domain = options.domain ? `; domain=${options.domain}` : '';
            const path = options.path ? `; path=${options.path}` : '; path=/';
            const sameSite = options.sameSite ? `; samesite=${options.sameSite}` : '; samesite=lax';
            const secure = options.secure ? '; secure' : '';
            const httpOnly = options.httpOnly ? '; httponly' : '';

            document.cookie = `${name}=${encodeURIComponent(value)}${expires}${domain}${path}${sameSite}${secure}${httpOnly}`;
          });
        },
      },
    }
  );
}

// Singleton pattern to ensure we only create one client instance
let supabaseInstance: ReturnType<typeof createClient> | null = null;

export function getSupabase() {
  if (!supabaseInstance) {
    supabaseInstance = createClient();
  }
  return supabaseInstance;
}