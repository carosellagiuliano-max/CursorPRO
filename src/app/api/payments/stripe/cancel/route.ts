import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';

const cancelSchema = z.object({
  session_id: z.string().min(1).optional(),
  booking_session_id: z.string().uuid().optional()
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('session_id');
    const bookingSessionId = searchParams.get('booking_session_id');

    const { session_id, booking_session_id } = cancelSchema.parse({
      session_id: sessionId,
      booking_session_id: bookingSessionId
    });

    const supabase = createServerClient();

    let bookingSession = null;

    // Try to find booking session by Stripe session ID or booking session ID
    if (session_id) {
      const { data } = await supabase
        .from('booking_sessions')
        .select('*')
        .eq('stripe_session_id', session_id)
        .single();
      bookingSession = data;
    } else if (booking_session_id) {
      const { data } = await supabase
        .from('booking_sessions')
        .select('*')
        .eq('id', booking_session_id)
        .single();
      bookingSession = data;
    }

    if (bookingSession) {
      // Update booking session status to cancelled
      await supabase
        .from('booking_sessions')
        .update({
          status: 'CANCELLED',
          updated_at: new Date().toISOString()
        })
        .eq('id', bookingSession.id);

      // Check if there was an associated booking and cancel it
      const { data: booking } = await supabase
        .from('bookings')
        .select('id')
        .eq('id', bookingSession.id)
        .single();

      if (booking) {
        await supabase
          .from('bookings')
          .update({
            status: 'CANCELLED',
            updated_at: new Date().toISOString()
          })
          .eq('id', booking.id);
      }
    }

    return NextResponse.json({
      success: false,
      cancelled: true,
      message: 'Payment was cancelled',
      details: {
        sessionId: session_id,
        bookingSessionId: booking_session_id,
        timestamp: new Date().toISOString()
      },
      nextSteps: [
        'Your appointment was not booked',
        'No charges were made to your account',
        'You can try booking again at any time',
        'Contact us if you need assistance'
      ]
    });

  } catch (error) {
    console.error('Payment cancellation processing failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid parameters', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to process payment cancellation' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { session_id, booking_session_id } = cancelSchema.parse(body);

    // Handle manual cancellation
    const supabase = createServerClient();

    if (booking_session_id) {
      await supabase
        .from('booking_sessions')
        .update({
          status: 'CANCELLED',
          updated_at: new Date().toISOString()
        })
        .eq('id', booking_session_id);
    }

    return NextResponse.json({
      success: true,
      message: 'Booking session cancelled successfully'
    });

  } catch (error) {
    console.error('Manual cancellation failed:', error);
    return NextResponse.json(
      { error: 'Failed to cancel booking session' },
      { status: 500 }
    );
  }
}