import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { SumUpService } from '@/lib/services/sumup-service';
import { createServerClient } from '@/lib/supabase/server';
import { createRateLimit } from '@/lib/utils/rate-limit';

const statusSchema = z.object({
  payment_link_id: z.string().optional(),
  booking_id: z.string().uuid().optional(),
  checkout_reference: z.string().optional()
}).refine(
  data => data.payment_link_id || data.booking_id || data.checkout_reference,
  'At least one identifier must be provided'
);

// Rate limiting for status checks
const limiter = createRateLimit.api();

export async function GET(request: NextRequest) {
  try {
    // Apply rate limiting
    const identifier = request.ip ?? 'anonymous';
    const rateLimitResult = await limiter.check(30, identifier); // 30 requests per minute

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '30',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.reset).toISOString()
          }
        }
      );
    }

    const { searchParams } = new URL(request.url);
    const paymentLinkId = searchParams.get('payment_link_id');
    const bookingId = searchParams.get('booking_id');
    const checkoutReference = searchParams.get('checkout_reference');

    const { payment_link_id, booking_id, checkout_reference } = statusSchema.parse({
      payment_link_id: paymentLinkId,
      booking_id: bookingId,
      checkout_reference: checkoutReference
    });

    const supabase = createServerClient();
    const sumUpService = new SumUpService();

    let paymentStatus = null;
    let bookingInfo = null;
    let actualPaymentLinkId = payment_link_id;

    // Find payment link ID if not provided directly
    if (!actualPaymentLinkId) {
      if (booking_id) {
        const { data: booking } = await supabase
          .from('bookings')
          .select('sumup_payment_id')
          .eq('id', booking_id)
          .single();

        actualPaymentLinkId = booking?.sumup_payment_id;
      } else if (checkout_reference) {
        const { data: session } = await supabase
          .from('booking_sessions')
          .select('sumup_payment_id')
          .eq('id', checkout_reference)
          .single();

        actualPaymentLinkId = session?.sumup_payment_id;
      }
    }

    if (!actualPaymentLinkId) {
      return NextResponse.json(
        { error: 'Payment link not found' },
        { status: 404 }
      );
    }

    // ALWAYS verify status with SumUp API (never trust database alone)
    try {
      paymentStatus = await sumUpService.getPaymentStatus(actualPaymentLinkId);
    } catch (error) {
      console.error('Failed to get SumUp payment status:', error);
      return NextResponse.json(
        { error: 'Could not verify payment status with SumUp' },
        { status: 502 }
      );
    }

    // Get booking information
    const { data: booking } = await supabase
      .from('bookings')
      .select(`
        id,
        status,
        start_time,
        end_time,
        customer_name,
        customer_email,
        customer_phone,
        total_price,
        payment_status,
        created_at,
        services(
          name,
          duration_minutes
        ),
        staff_members(
          first_name,
          last_name,
          email
        )
      `)
      .eq('sumup_payment_id', actualPaymentLinkId)
      .single();

    if (booking) {
      bookingInfo = {
        id: booking.id,
        status: booking.status,
        service: booking.services?.name || 'Unknown Service',
        staff: booking.staff_members
          ? `${booking.staff_members.first_name} ${booking.staff_members.last_name}`
          : 'Unknown Staff',
        customer: {
          name: booking.customer_name,
          email: booking.customer_email,
          phone: booking.customer_phone
        },
        appointment: {
          startTime: booking.start_time,
          endTime: booking.end_time,
          duration: booking.services?.duration_minutes
        },
        payment: {
          amount: booking.total_price,
          status: booking.payment_status,
          provider: 'SUMUP'
        },
        createdAt: booking.created_at
      };
    }

    // Check if payment status has changed and update database
    if (booking && paymentStatus.status === 'PAID' && booking.status !== 'CONFIRMED') {
      // Update booking status
      await supabase
        .from('bookings')
        .update({
          status: 'CONFIRMED',
          payment_status: 'PAID',
          updated_at: new Date().toISOString()
        })
        .eq('id', booking.id);

      // Update payment record
      await supabase
        .from('payments')
        .update({
          status: 'COMPLETED',
          processed_at: paymentStatus.paidAt?.toISOString() || new Date().toISOString()
        })
        .eq('provider_payment_id', actualPaymentLinkId);
    }

    return NextResponse.json({
      success: true,
      verified: true,
      payment: {
        id: actualPaymentLinkId,
        status: paymentStatus.status,
        amount: paymentStatus.amount,
        currency: paymentStatus.currency,
        paidAt: paymentStatus.paidAt,
        transaction: paymentStatus.transaction
      },
      booking: bookingInfo,
      timestamp: new Date().toISOString(),
      message: getStatusMessage(paymentStatus.status)
    });

  } catch (error) {
    console.error('SumUp status check failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid parameters', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to check SumUp payment status' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { payment_link_id, booking_id, checkout_reference } = statusSchema.parse(body);

    // Same logic as GET but with POST body
    // This allows for more complex status checks if needed
    const url = new URL(request.url);
    if (payment_link_id) url.searchParams.set('payment_link_id', payment_link_id);
    if (booking_id) url.searchParams.set('booking_id', booking_id);
    if (checkout_reference) url.searchParams.set('checkout_reference', checkout_reference);

    const getRequest = new NextRequest(url);
    return await GET(getRequest);

  } catch (error) {
    console.error('SumUp status check failed:', error);
    return NextResponse.json(
      { error: 'Failed to check SumUp payment status' },
      { status: 500 }
    );
  }
}

function getStatusMessage(status: string): string {
  switch (status) {
    case 'PAID':
      return 'Payment completed successfully';
    case 'PENDING':
      return 'Payment is pending - waiting for customer action';
    case 'CANCELLED':
      return 'Payment was cancelled by customer';
    case 'EXPIRED':
      return 'Payment link has expired';
    case 'FAILED':
      return 'Payment failed - please try again';
    default:
      return 'Payment status unknown';
  }
}