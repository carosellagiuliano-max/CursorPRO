import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get('code');
    const next = searchParams.get('redirect') || '/portal';

    if (code) {
      const supabase = createServerClient();

      // Exchange the auth code for a session
      const { data: authData, error: authError } = await supabase.auth.exchangeCodeForSession(code);

      if (authError) {
        console.error('Auth callback error:', authError);
        return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent('Authentication failed')}`);
      }

      if (authData.session && authData.user) {
        // Check if user profile exists
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id, role, active, first_name, last_name')
          .eq('id', authData.user.id)
          .single();

        if (profileError && profileError.code === 'PGRST116') {
          // Profile doesn't exist, create one
          const userMetadata = authData.user.user_metadata || {};

          const { error: createError } = await supabase
            .from('profiles')
            .insert({
              id: authData.user.id,
              email: authData.user.email!,
              first_name: userMetadata.first_name || userMetadata.given_name || '',
              last_name: userMetadata.last_name || userMetadata.family_name || '',
              phone: userMetadata.phone || '',
              role: 'CUSTOMER',
              active: true,
              marketing_consent: userMetadata.marketing_consent || false,
              created_at: new Date().toISOString()
            });

          if (createError) {
            console.error('Profile creation error:', createError);
            // Continue anyway, profile might be created by trigger
          }
        } else if (profile && !profile.active) {
          // Account is deactivated
          await supabase.auth.signOut();
          return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent('Your account is deactivated')}`);
        }

        // Determine redirect URL based on user role
        let redirectUrl = next;
        if (profile?.role === 'ADMIN' || profile?.role === 'STAFF') {
          redirectUrl = '/admin';
        }

        return NextResponse.redirect(`${origin}${redirectUrl}`);
      }
    }

    // If no code or session creation failed
    return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent('Authentication failed')}`);

  } catch (error) {
    console.error('Auth callback processing failed:', error);
    const { origin } = new URL(request.url);
    return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent('Authentication failed')}`);
  }
}