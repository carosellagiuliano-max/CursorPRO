import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { StripeService } from '@/lib/services/stripe-service';

export async function POST(request: NextRequest) {
  try {
    // Get the raw body as a buffer - CRITICAL for Stripe webhook signature verification
    const rawBody = await request.text();

    // Get Stripe signature from headers
    const headersList = headers();
    const signature = headersList.get('stripe-signature');

    if (!signature) {
      console.error('Missing Stripe signature header');
      return NextResponse.json(
        { error: 'Missing signature' },
        { status: 400 }
      );
    }

    // Initialize Stripe service and handle webhook
    const stripeService = new StripeService();
    const result = await stripeService.handleWebhook(rawBody, signature);

    // Log webhook processing
    console.log(`Stripe webhook processed: ${result.eventType}, handled: ${result.handled}`);

    return NextResponse.json({
      received: true,
      eventType: result.eventType,
      handled: result.handled,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Stripe webhook processing failed:', error);

    // Return 400 for signature verification failures
    if (error instanceof Error && error.message.includes('signature')) {
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 400 }
      );
    }

    // Return 500 for other processing errors
    // Stripe will retry webhooks that receive 5xx responses
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}

// Stripe webhooks only use POST
export async function GET() {
  return NextResponse.json(
    { error: 'Method not allowed' },
    { status: 405 }
  );
}

// Prevent Next.js from parsing the body as JSON
// This is crucial for webhook signature verification
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';