import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { StripeService } from '@/lib/services/stripe-service';
import { createServerClient } from '@/lib/supabase/server';
import { SwissTimeUtils } from '@/lib/utils/time';

const successSchema = z.object({
  session_id: z.string().min(1)
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('session_id');

    const { session_id } = successSchema.parse({ session_id: sessionId });

    // Process the successful payment
    const stripeService = new StripeService();
    const { bookingId } = await stripeService.processSuccessfulPayment(session_id);

    // Get booking details for confirmation
    const supabase = createServerClient();
    const { data: booking, error } = await supabase
      .from('bookings')
      .select(`
        *,
        services(
          name,
          duration_minutes,
          price
        ),
        staff_members(
          first_name,
          last_name,
          email
        )
      `)
      .eq('id', bookingId)
      .single();

    if (error || !booking) {
      return NextResponse.json(
        { error: 'Booking not found' },
        { status: 404 }
      );
    }

    // Here you could trigger email notifications, calendar invites, etc.
    // For now, we'll just return the booking confirmation

    return NextResponse.json({
      success: true,
      booking: {
        id: booking.id,
        confirmationNumber: booking.id.slice(0, 8).toUpperCase(),
        service: {
          name: booking.services.name,
          duration: booking.services.duration_minutes,
          price: booking.services.price
        },
        staff: {
          name: `${booking.staff_members.first_name} ${booking.staff_members.last_name}`,
          email: booking.staff_members.email
        },
        customer: {
          name: booking.customer_name,
          email: booking.customer_email,
          phone: booking.customer_phone
        },
        appointment: {
          startTime: booking.start_time,
          endTime: booking.end_time,
          formattedDateTime: SwissTimeUtils.formatDateTime(new Date(booking.start_time)),
          status: booking.status
        },
        payment: {
          amount: booking.total_price,
          currency: 'CHF',
          status: booking.payment_status,
          provider: booking.payment_provider,
          paidAt: booking.created_at
        }
      },
      message: 'Your appointment has been confirmed!',
      nextSteps: [
        'You will receive a confirmation email shortly',
        'Add the appointment to your calendar',
        'Arrive 5 minutes before your appointment time',
        'Contact us if you need to reschedule'
      ]
    });

  } catch (error) {
    console.error('Payment success processing failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid session ID', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to process payment success' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { session_id } = successSchema.parse(body);

    // Same logic as GET but for POST requests
    const stripeService = new StripeService();
    const { bookingId } = await stripeService.processSuccessfulPayment(session_id);

    return NextResponse.json({
      success: true,
      bookingId,
      message: 'Payment processed successfully'
    });

  } catch (error) {
    console.error('Payment success processing failed:', error);
    return NextResponse.json(
      { error: 'Failed to process payment success' },
      { status: 500 }
    );
  }
}