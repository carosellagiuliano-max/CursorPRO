import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { SumUpService } from '@/lib/services/sumup-service';
import { createServerClient } from '@/lib/supabase/server';
import { createRateLimit } from '@/lib/utils/rate-limit';

const createSumUpLinkSchema = z.object({
  bookingSessionId: z.string().uuid(),
  description: z.string().optional(),
  returnUrl: z.string().url().optional(),
  sendSMS: z.boolean().default(false)
});

// Rate limiting for payment link creation
const limiter = createRateLimit.payment();

export async function POST(request: NextRequest) {
  try {
    // Apply rate limiting
    const identifier = request.ip ?? 'anonymous';
    const rateLimitResult = await limiter.check(5, identifier); // 5 requests per minute

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '5',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.reset).toISOString()
          }
        }
      );
    }

    const body = await request.json();
    const { bookingSessionId, description, returnUrl, sendSMS } = createSumUpLinkSchema.parse(body);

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
          duration_minutes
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

    // Check if booking session is still valid
    const now = new Date();
    const expiresAt = new Date(bookingSession.expires_at);

    if (now > expiresAt) {
      return NextResponse.json(
        { error: 'Booking session has expired' },
        { status: 410 }
      );
    }

    // Validate time slot availability (prevent double bookings)
    const { data: conflictingBookings } = await supabase
      .from('bookings')
      .select('id')
      .eq('staff_id', bookingSession.staff_id)
      .in('status', ['PENDING', 'CONFIRMED'])
      .gte('start_time', bookingSession.start_time)
      .lte('start_time', bookingSession.end_time);

    if (conflictingBookings && conflictingBookings.length > 0) {
      return NextResponse.json(
        { error: 'Time slot is no longer available' },
        { status: 409 }
      );
    }

    // Create enriched booking session for SumUp
    const enrichedBookingSession = {
      ...bookingSession,
      serviceName: bookingSession.services.name,
      staffName: `${bookingSession.staff_members.first_name} ${bookingSession.staff_members.last_name}`,
      totalPrice: bookingSession.services.price, // CHF amount as decimal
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

    // Create SumUp payment link
    const sumUpService = new SumUpService();

    const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/sumup/webhook`;

    const { paymentLinkId, checkoutUrl, qrCodeUrl } = await sumUpService.createPaymentLink({
      bookingSession: enrichedBookingSession,
      description: description || `Salon-Termin: ${bookingSession.services.name}`,
      returnUrl: returnUrl || `${process.env.NEXT_PUBLIC_APP_URL}/booking/success`,
      webhookUrl
    });

    // Update booking session with SumUp payment link ID
    await supabase
      .from('booking_sessions')
      .update({
        sumup_payment_id: paymentLinkId,
        payment_method: 'SUMUP',
        updated_at: new Date().toISOString()
      })
      .eq('id', bookingSessionId);

    // Send SMS if requested
    let smsStatus = null;
    if (sendSMS) {
      try {
        const smsSent = await sumUpService.sendPaymentLinkSMS(
          paymentLinkId,
          bookingSession.customer_phone
        );
        smsStatus = {
          sent: smsSent,
          phone: bookingSession.customer_phone
        };
      } catch (error) {
        console.warn('Failed to send SMS:', error);
        smsStatus = {
          sent: false,
          error: 'SMS sending failed'
        };
      }
    }

    return NextResponse.json({
      success: true,
      paymentLink: {
        id: paymentLinkId,
        url: checkoutUrl,
        qrCode: qrCodeUrl,
        expiresAt: bookingSession.expires_at
      },
      booking: {
        id: bookingSession.id,
        service: bookingSession.services.name,
        staff: `${bookingSession.staff_members.first_name} ${bookingSession.staff_members.last_name}`,
        amount: bookingSession.services.price,
        currency: 'CHF',
        appointmentTime: bookingSession.start_time
      },
      sms: smsStatus,
      instructions: [
        'Der Zahlungslink ist 15 Minuten gültig',
        'Sie erhalten eine Bestätigung nach erfolgreicher Zahlung',
        'Kontaktieren Sie uns bei Problemen',
        'Der QR-Code kann auch vor Ort gescannt werden'
      ]
    });

  } catch (error) {
    console.error('SumUp payment link creation failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to create SumUp payment link' },
      { status: 500 }
    );
  }
}

// Health check
export async function GET() {
  return NextResponse.json({
    status: 'healthy',
    service: 'sumup-payment-links',
    timestamp: new Date().toISOString()
  });
}