import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { SumUpService } from '@/lib/services/sumup-service';
import { createServerClient } from '@/lib/supabase/server';
import { createRateLimit } from '@/lib/utils/rate-limit';

const cancelSchema = z.object({
  payment_link_id: z.string().min(1),
  reason: z.string().optional()
});

// Rate limiting for cancellation requests
const limiter = createRateLimit.strict();

export async function POST(request: NextRequest) {
  try {
    // Apply rate limiting
    const identifier = request.ip ?? 'anonymous';
    const rateLimitResult = await limiter.check(10, identifier); // 10 requests per minute

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '10',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.reset).toISOString()
          }
        }
      );
    }

    const body = await request.json();
    const { payment_link_id, reason } = cancelSchema.parse(body);

    const supabase = createServerClient();
    const sumUpService = new SumUpService();

    // First, verify current payment status
    let currentStatus;
    try {
      currentStatus = await sumUpService.getPaymentStatus(payment_link_id);
    } catch (error) {
      return NextResponse.json(
        { error: 'Payment link not found or inaccessible' },
        { status: 404 }
      );
    }

    // Check if payment can be cancelled
    if (currentStatus.status === 'PAID') {
      return NextResponse.json(
        { error: 'Cannot cancel paid payment' },
        { status: 409 }
      );
    }

    if (currentStatus.status === 'CANCELLED' || currentStatus.status === 'EXPIRED') {
      return NextResponse.json(
        { error: 'Payment link is already cancelled or expired' },
        { status: 409 }
      );
    }

    // Cancel payment link with SumUp
    const cancelled = await sumUpService.cancelPaymentLink(payment_link_id);

    if (!cancelled) {
      return NextResponse.json(
        { error: 'Failed to cancel payment link with SumUp' },
        { status: 502 }
      );
    }

    // Update booking session status
    const { error: sessionUpdateError } = await supabase
      .from('booking_sessions')
      .update({
        status: 'CANCELLED',
        updated_at: new Date().toISOString()
      })
      .eq('sumup_payment_id', payment_link_id);

    if (sessionUpdateError) {
      console.warn('Failed to update booking session:', sessionUpdateError);
    }

    // Cancel any associated booking
    const { error: bookingUpdateError } = await supabase
      .from('bookings')
      .update({
        status: 'CANCELLED',
        updated_at: new Date().toISOString(),
        notes: reason ? `Cancelled: ${reason}` : 'Payment link cancelled'
      })
      .eq('sumup_payment_id', payment_link_id);

    if (bookingUpdateError) {
      console.warn('Failed to update booking:', bookingUpdateError);
    }

    // Update payment status
    await supabase
      .from('payments')
      .update({
        status: 'CANCELLED',
        processed_at: new Date().toISOString()
      })
      .eq('provider_payment_id', payment_link_id);

    return NextResponse.json({
      success: true,
      cancelled: true,
      paymentLinkId: payment_link_id,
      previousStatus: currentStatus.status,
      reason: reason || 'Manual cancellation',
      timestamp: new Date().toISOString(),
      message: 'Payment link cancelled successfully'
    });

  } catch (error) {
    console.error('SumUp payment cancellation failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to cancel SumUp payment link' },
      { status: 500 }
    );
  }
}

// GET endpoint for cancellation status
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const paymentLinkId = searchParams.get('payment_link_id');

    if (!paymentLinkId) {
      return NextResponse.json(
        { error: 'payment_link_id parameter is required' },
        { status: 400 }
      );
    }

    const sumUpService = new SumUpService();

    // Check current status
    try {
      const status = await sumUpService.getPaymentStatus(paymentLinkId);

      return NextResponse.json({
        paymentLinkId,
        status: status.status,
        canCancel: status.status === 'PENDING',
        amount: status.amount,
        currency: status.currency,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      return NextResponse.json(
        { error: 'Payment link not found' },
        { status: 404 }
      );
    }

  } catch (error) {
    console.error('Failed to check cancellation status:', error);
    return NextResponse.json(
      { error: 'Failed to check payment status' },
      { status: 500 }
    );
  }
}