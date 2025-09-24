'use client';

import * as React from 'react';
import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import type { User, Session } from '@supabase/supabase-js';

import { createBrowserClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database.types';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isAuthenticated: boolean;
  hasRole: (role: string | string[]) => boolean;
  isAdmin: boolean;
  isStaff: boolean;
  isCustomer: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const router = useRouter();
  const pathname = usePathname();

  const supabase = createBrowserClient();

  useEffect(() => {
    // Get initial session
    getInitialSession();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state change:', event, session?.user?.email);

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        await loadUserProfile(session.user.id);
      } else {
        setProfile(null);
      }

      // Handle different auth events
      switch (event) {
        case 'SIGNED_IN':
          handleSignIn(session);
          break;
        case 'SIGNED_OUT':
          handleSignOut();
          break;
        case 'TOKEN_REFRESHED':
          // Session refreshed, no action needed
          break;
        case 'USER_UPDATED':
          // User data updated
          if (session?.user) {
            await loadUserProfile(session.user.id);
          }
          break;
      }

      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const getInitialSession = async () => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.error('Error getting session:', error);
        setLoading(false);
        return;
      }

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        await loadUserProfile(session.user.id);
      }
    } catch (error) {
      console.error('Failed to get initial session:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUserProfile = async (userId: string) => {
    try {
      const { data: profileData, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // Profile doesn't exist, this might be a new user
          console.warn('Profile not found for user:', userId);
          setProfile(null);
          return;
        }
        throw error;
      }

      setProfile(profileData as Profile);
    } catch (error) {
      console.error('Failed to load user profile:', error);
      setProfile(null);
    }
  };

  const handleSignIn = (session: Session | null) => {
    if (!session) return;

    // Redirect based on the current path and user role
    const isAuthPage = pathname.startsWith('/auth');
    const isPublicPage = ['/', '/services', '/contact', '/about'].includes(pathname);

    if (isAuthPage) {
      // User was on auth page, redirect to appropriate dashboard
      const redirectTo = profile?.role === 'ADMIN' || profile?.role === 'STAFF'
        ? '/admin'
        : '/portal';
      router.replace(redirectTo);
    } else if (!isPublicPage && !pathname.startsWith('/portal') && !pathname.startsWith('/admin')) {
      // User was trying to access protected content, redirect to appropriate area
      const redirectTo = profile?.role === 'ADMIN' || profile?.role === 'STAFF'
        ? '/admin'
        : '/portal';
      router.replace(redirectTo);
    }
  };

  const handleSignOut = () => {
    setProfile(null);

    // Redirect to home page if user was in protected area
    const protectedPaths = ['/portal', '/admin', '/booking'];
    if (protectedPaths.some(path => pathname.startsWith(path))) {
      router.replace('/');
    }
  };

  const signOut = async () => {
    try {
      setLoading(true);
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error('Sign out error:', error);
        throw error;
      }

      // Clear state is handled by the auth state change listener
    } catch (error) {
      console.error('Failed to sign out:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await loadUserProfile(user.id);
    }
  };

  // Helper methods
  const isAuthenticated = !!user && !!session;

  const hasRole = (roles: string | string[]): boolean => {
    if (!profile) return false;

    const roleArray = Array.isArray(roles) ? roles : [roles];
    return roleArray.includes(profile.role);
  };

  const isAdmin = hasRole('ADMIN');
  const isStaff = hasRole(['ADMIN', 'STAFF']);
  const isCustomer = hasRole('CUSTOMER');

  const contextValue: AuthContextType = {
    user,
    session,
    profile,
    loading,
    signOut,
    refreshProfile,
    isAuthenticated,
    hasRole,
    isAdmin,
    isStaff,
    isCustomer,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}

// Higher-order component for protecting routes
interface WithAuthOptions {
  requiredRole?: string | string[];
  redirectTo?: string;
  loadingComponent?: React.ComponentType;
}

export function withAuth<P extends object>(
  Component: React.ComponentType<P>,
  options: WithAuthOptions = {}
) {
  const {
    requiredRole,
    redirectTo = '/auth/login',
    loadingComponent: LoadingComponent
  } = options;

  return function AuthenticatedComponent(props: P) {
    const { isAuthenticated, hasRole, loading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
      if (loading) return;

      if (!isAuthenticated) {
        const redirectUrl = `${redirectTo}?redirect=${encodeURIComponent(pathname)}`;
        router.replace(redirectUrl);
        return;
      }

      if (requiredRole && !hasRole(requiredRole)) {
        // User is authenticated but doesn't have required role
        router.replace('/unauthorized');
        return;
      }
    }, [isAuthenticated, hasRole, loading, pathname]);

    if (loading) {
      if (LoadingComponent) {
        return <LoadingComponent />;
      }

      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      );
    }

    if (!isAuthenticated || (requiredRole && !hasRole(requiredRole))) {
      return null;
    }

    return <Component {...props} />;
  };
}

// Hook for conditional authentication
export function useRequireAuth(requiredRole?: string | string[]) {
  const { isAuthenticated, hasRole, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;

    if (!isAuthenticated) {
      const redirectUrl = `/auth/login?redirect=${encodeURIComponent(pathname)}`;
      router.replace(redirectUrl);
      return;
    }

    if (requiredRole && !hasRole(requiredRole)) {
      router.replace('/unauthorized');
      return;
    }
  }, [isAuthenticated, hasRole, loading, requiredRole, pathname]);

  return {
    isAuthenticated: isAuthenticated && (!requiredRole || hasRole(requiredRole)),
    loading
  };
}