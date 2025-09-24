import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { StripeService } from '@/lib/services/stripe-service';
import { createServerClient } from '@/lib/supabase/server';
import { rateLimit } from '@/lib/utils/rate-limit';

const createCheckoutSchema = z.object({
  bookingSessionId: z.string().uuid(),
  successUrl: z.string().url(),
  cancelUrl: z.string().url()
});

// Rate limiting: 10 requests per minute per IP
const limiter = rateLimit({
  interval: 60 * 1000, // 1 minute
  uniqueTokenPerInterval: 500, // Max 500 unique IPs per interval
});

export async function POST(request: NextRequest) {
  try {
    // Apply rate limiting
    const identifier = request.ip ?? 'anonymous';
    const rateLimitResult = await limiter.check(10, identifier);

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': new Date(Date.now() + rateLimitResult.reset).toISOString()
          }
        }
      );
    }

    const body = await request.json();
    const { bookingSessionId, successUrl, cancelUrl } = createCheckoutSchema.parse(body);

    // Retrieve booking session from database
    const supabase = createServerClient();
    const { data: bookingSession, error } = await supabase
      .from('booking_sessions')
      .select(`
        *,
        services(
          id,
          name,
          price,
          duration_minutes,
          image_url
        ),
        staff_members(
          id,
          first_name,
          last_name
        )
      `)
      .eq('id', bookingSessionId)
      .eq('status', 'PENDING')
      .single();

    if (error || !bookingSession) {
      return NextResponse.json(
        { error: 'Booking session not found or expired' },
        { status: 404 }
      );
    }

    // Check if booking session is still valid (not expired)
    const now = new Date();
    const expiresAt = new Date(bookingSession.expires_at);

    if (now > expiresAt) {
      return NextResponse.json(
        { error: 'Booking session has expired' },
        { status: 410 }
      );
    }

    // Validate that the time slot is still available
    // This prevents double bookings during the payment process
    const { data: conflictingBookings } = await supabase
      .from('bookings')
      .select('id')
      .eq('staff_id', bookingSession.staff_id)
      .eq('status', 'CONFIRMED')
      .gte('start_time', bookingSession.start_time)
      .lte('start_time', bookingSession.end_time);

    if (conflictingBookings && conflictingBookings.length > 0) {
      return NextResponse.json(
        { error: 'Time slot is no longer available' },
        { status: 409 }
      );
    }

    // Create Stripe checkout session
    const stripeService = new StripeService();

    const enrichedBookingSession = {
      ...bookingSession,
      serviceName: bookingSession.services.name,
      serviceImageUrl: bookingSession.services.image_url,
      staffName: `${bookingSession.staff_members.first_name} ${bookingSession.staff_members.last_name}`,
      totalPrice: bookingSession.services.price,
      startTime: new Date(bookingSession.start_time),
      endTime: new Date(bookingSession.end_time),
      expiresAt: new Date(bookingSession.expires_at),
      customerInfo: {
        firstName: bookingSession.customer_first_name,
        lastName: bookingSession.customer_last_name,
        email: bookingSession.customer_email,
        phone: bookingSession.customer_phone
      }
    };

    const { sessionId, url } = await stripeService.createCheckoutSession({
      bookingSession: enrichedBookingSession,
      successUrl,
      cancelUrl,
      customerEmail: bookingSession.customer_email
    });

    // Update booking session with Stripe session ID
    await supabase
      .from('booking_sessions')
      .update({
        stripe_session_id: sessionId,
        updated_at: new Date().toISOString()
      })
      .eq('id', bookingSessionId);

    return NextResponse.json({
      sessionId,
      url,
      expiresAt: bookingSession.expires_at
    });

  } catch (error) {
    console.error('Stripe checkout creation failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to create checkout session' },
      { status: 500 }
    );
  }
}

// Health check endpoint
export async function GET() {
  return NextResponse.json({
    status: 'healthy',
    service: 'stripe-checkout',
    timestamp: new Date().toISOString()
  });
}