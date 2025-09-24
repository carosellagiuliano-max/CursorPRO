import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { SumUpService } from '@/lib/services/sumup-service';
import { SwissValidation } from '@/lib/utils/swiss-validation';
import { createRateLimit } from '@/lib/utils/rate-limit';

const sendSMSSchema = z.object({
  payment_link_id: z.string().min(1),
  phone_number: z.string().min(1).refine(
    (phone) => SwissValidation.validatePhoneNumber(phone).isValid,
    'Invalid Swiss phone number'
  ),
  custom_message: z.string().optional()
});

// Strict rate limiting for SMS (expensive and can be abused)
const limiter = createRateLimit.auth(); // 3 requests per minute

export async function POST(request: NextRequest) {
  try {
    // Apply strict rate limiting
    const identifier = request.ip ?? 'anonymous';
    const rateLimitResult = await limiter.check(3, identifier);

    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded for SMS sending' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': '3',
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': new Date(rateLimitResult.reset).toISOString(),
            'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString()
          }
        }
      );
    }

    const body = await request.json();
    const { payment_link_id, phone_number, custom_message } = sendSMSSchema.parse(body);

    const sumUpService = new SumUpService();

    // Verify payment link exists and is valid
    let paymentStatus;
    try {
      paymentStatus = await sumUpService.getPaymentStatus(payment_link_id);
    } catch (error) {
      return NextResponse.json(
        { error: 'Payment link not found or invalid' },
        { status: 404 }
      );
    }

    // Check if payment link is still pending
    if (paymentStatus.status !== 'PENDING') {
      return NextResponse.json(
        {
          error: 'Payment link is not pending',
          currentStatus: paymentStatus.status
        },
        { status: 409 }
      );
    }

    // Format phone number
    const phoneValidation = SwissValidation.validatePhoneNumber(phone_number);
    if (!phoneValidation.isValid) {
      return NextResponse.json(
        { error: 'Invalid phone number format' },
        { status: 400 }
      );
    }

    // Send SMS
    try {
      const smsSent = await sumUpService.sendPaymentLinkSMS(
        payment_link_id,
        phoneValidation.formatted!
      );

      if (!smsSent) {
        return NextResponse.json(
          { error: 'Failed to send SMS' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        sent: true,
        paymentLinkId: payment_link_id,
        phoneNumber: phoneValidation.formatted,
        message: custom_message || 'Standard payment link message sent',
        timestamp: new Date().toISOString(),
        paymentDetails: {
          amount: paymentStatus.amount,
          currency: paymentStatus.currency,
          status: paymentStatus.status
        }
      });

    } catch (error) {
      console.error('SMS sending failed:', error);
      return NextResponse.json(
        {
          error: 'SMS service temporarily unavailable',
          paymentLinkId: payment_link_id,
          phoneNumber: phoneValidation.formatted
        },
        { status: 503 }
      );
    }

  } catch (error) {
    console.error('SMS sending request failed:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to process SMS request' },
      { status: 500 }
    );
  }
}

// GET endpoint to check SMS capability and rates
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const phoneNumber = searchParams.get('phone_number');

    let phoneValidation = null;
    if (phoneNumber) {
      phoneValidation = SwissValidation.validatePhoneNumber(phoneNumber);
    }

    return NextResponse.json({
      smsEnabled: true,
      supportedCountries: ['CH', 'Switzerland'],
      rateLimit: {
        requests: 3,
        window: '1 minute',
        currentUsage: 0 // Would need to implement actual tracking
      },
      phoneValidation: phoneNumber ? {
        isValid: phoneValidation!.isValid,
        formatted: phoneValidation!.formatted,
        original: phoneNumber
      } : null,
      messagePreview: 'Zahlung für Ihren Salon-Termin: [LINK]\n\nBetrag: CHF [AMOUNT]\nReferenz: [REF]\n\nSchnittwerk - Ihr Friseursalon',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('SMS info request failed:', error);
    return NextResponse.json(
      { error: 'Failed to get SMS information' },
      { status: 500 }
    );
  }
}