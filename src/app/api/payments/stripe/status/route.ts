import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { StripeService } from '@/lib/services/stripe-service';
import { createServerClient } from '@/lib/supabase/server';
import { createRateLimit } from '@/lib/utils/rate-limit';

const statusSchema = z.object({
  payment_intent_id: z.string().optional(),
  session_id: z.string().optional(),
  booking_id: z.string().uuid().optional()
}).refine(
  data => data.payment_intent_id || data.session_id || data.booking_id,
  'At least one identifier must be provided'
);

// Rate limiting for status checks
const limiter = createRateLimit.api();

export async function GET(request: NextRequest) {
  try {
    // Apply rate limiting
    const identifier = request.ip ?? 'anonymous';
    const rateLimitResult = await limiter.check(50, identifier); // 50 requests per minute

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '50',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.reset).toISOString()
          }
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const paymentIntentId = searchParams.get('payment_intent_id');
    const sessionId = searchParams.get('session_id');
    const bookingId = searchParams.get('booking_id');

    const { payment_intent_id, session_id, booking_id } = statusSchema.parse({
      payment_intent_id: paymentIntentId,
      session_id: sessionId,
      booking_id: bookingId
    });

    const supabase = createServerClient();
    const stripeService = new StripeService();

    let paymentStatus = null;
    let bookingInfo = null;

    // Handle different identifier types
    if (payment_intent_id) {
      // Direct payment intent status check
      paymentStatus = await stripeService.getPaymentStatus(payment_intent_id);

      // Get associated booking
      const { data: booking } = await supabase
        .from('bookings')
        .select(`
          id,
          status,
          start_time,
          end_time,
          customer_name,
          customer_email,
          services(name),
          staff_members(first_name, last_name)
        `)
        .eq('stripe_payment_id', payment_intent_id)
        .single();

      bookingInfo = booking;

    } else if (session_id) {
      // Checkout session status check
      const session = await stripeService.getCheckoutSession(session_id);

      paymentStatus = {
        status: session.payment_status || 'unknown',
        amount: session.amount_total ? session.amount_total / 100 : 0, // Convert from cents
        currency: session.currency?.toUpperCase() || 'CHF'
      };

      // Get associated booking
      const bookingSessionId = session.metadata?.booking_session_id;
      if (bookingSessionId) {
        const { data: booking } = await supabase
          .from('bookings')
          .select(`
            id,
            status,
            start_time,
            end_time,
            customer_name,
            customer_email,
            services(name),
            staff_members(first_name, last_name)
          `)
          .eq('id', bookingSessionId)
          .single();

        bookingInfo = booking;
      }

    } else if (booking_id) {
      // Booking-based status check
      const { data: booking, error } = await supabase
        .from('bookings')
        .select(`
          *,
          services(name, price),
          staff_members(first_name, last_name)
        `)
        .eq('id', booking_id)
        .single();

      if (error || !booking) {
        return NextResponse.json(
          { error: 'Booking not found' },
          { status: 404 }
        );
      }

      bookingInfo = booking;

      // Get payment status if available
      if (booking.stripe_payment_id) {
        try {
          paymentStatus = await stripeService.getPaymentStatus(booking.stripe_payment_id);
        } catch (error) {
          console.warn('Could not fetch Stripe payment status:', error);
          paymentStatus = {
            status: booking.payment_status?.toLowerCase() || 'unknown',
            amount: booking.total_price,
            currency: 'CHF'
          };
        }
      } else {
        paymentStatus = {
          status: booking.payment_status?.toLowerCase() || 'unknown',
          amount: booking.total_price,
          currency: 'CHF'
        };
      }
    }

    return NextResponse.json({
      success: true,
      payment: paymentStatus,
      booking: bookingInfo ? {
        id: bookingInfo.id,
        status: bookingInfo.status,
        service: bookingInfo.services?.name || 'Unknown Service',
        staff: bookingInfo.staff_members
          ? `${bookingInfo.staff_members.first_name} ${bookingInfo.staff_members.last_name}`
          : 'Unknown Staff',
        customer: {
          name: bookingInfo.customer_name,
          email: bookingInfo.customer_email
        },
        appointment: {
          startTime: bookingInfo.start_time,
          endTime: bookingInfo.end_time
        }
      } : null,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Payment status check failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid parameters', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to check payment status' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { payment_intent_id, session_id, booking_id } = statusSchema.parse(body);

    // Same logic as GET but with POST body
    // This allows for more complex status checks if needed
    return await GET(request);

  } catch (error) {
    console.error('Payment status check failed:', error);
    return NextResponse.json(
      { error: 'Failed to check payment status' },
      { status: 500 }
    );
  }
}