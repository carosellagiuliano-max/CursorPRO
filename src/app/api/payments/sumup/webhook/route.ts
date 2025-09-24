import { NextRequest, NextResponse } from 'next/server';
import { SumUpService } from '@/lib/services/sumup-service';
import { headers } from 'next/headers';

export async function POST(request: NextRequest) {
  try {
    // Get webhook payload
    const webhookData = await request.json();

    // Optional: Verify webhook signature if SumUp provides one
    // Note: SumUp webhook signature verification may differ from Stripe
    const headersList = headers();
    const signature = headersList.get('sumup-signature') || headersList.get('x-sumup-signature');

    // Log incoming webhook for debugging
    console.log('SumUp webhook received:', {
      type: webhookData.event_type || 'unknown',
      checkoutId: webhookData.checkout_id || webhookData.id,
      timestamp: new Date().toISOString()
    });

    // Process webhook with mandatory API verification
    const sumUpService = new SumUpService();
    const result = await sumUpService.handleWebhook(webhookData);

    // Log processing result
    console.log(`SumUp webhook processed: handled=${result.handled}, verified=${result.verified}`);

    // Always respond with 200 OK to prevent retries for processed events
    return NextResponse.json({
      received: true,
      handled: result.handled,
      verified: result.verified,
      timestamp: new Date().toISOString(),
      message: result.verified
        ? 'Webhook processed and verified with SumUp API'
        : 'Webhook received but verification failed'
    });

  } catch (error) {
    console.error('SumUp webhook processing failed:', error);

    // Log error details for debugging
    console.error('Webhook error details:', {
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });

    // Return 200 even on errors to prevent excessive retries
    // Log the error but don't let webhook retries flood our system
    return NextResponse.json({
      received: true,
      handled: false,
      error: 'Webhook processing failed',
      timestamp: new Date().toISOString()
    });
  }
}

// SumUp webhooks only use POST
export async function GET() {
  return NextResponse.json({
    error: 'Method not allowed',
    message: 'SumUp webhooks only accept POST requests'
  }, { status: 405 });
}

// Prevent body parsing issues
export const dynamic = 'force-dynamic';