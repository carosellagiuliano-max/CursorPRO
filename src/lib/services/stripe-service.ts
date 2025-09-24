import Stripe from 'stripe';
import { SwissTimeUtils } from '@/lib/utils/time';
import type { BookingSession, Service, StaffMember, Booking } from '@/types/database.types';
import { createServerClient } from '@/lib/supabase/server';

export class StripeService {
  private stripe: Stripe;

  constructor() {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error('STRIPE_SECRET_KEY is required');
    }

    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2024-11-20.acacia',
      typescript: true,
    });
  }

  /**
   * Create a Stripe Checkout Session for appointment booking
   * IMPORTANT: CHF amounts must be converted to Rappen (multiply by 100)
   */
  async createCheckoutSession({
    bookingSession,
    successUrl,
    cancelUrl,
    customerEmail
  }: {
    bookingSession: BookingSession;
    successUrl: string;
    cancelUrl: string;
    customerEmail: string;
  }): Promise<{ sessionId: string; url: string }> {
    try {
      // Convert CHF to Rappen (Swiss requirement for Stripe)
      const amountInRappen = SwissTimeUtils.chfToRappen(bookingSession.totalPrice);

      // Create or retrieve customer
      const customer = await this.findOrCreateCustomer({
        email: customerEmail,
        name: `${bookingSession.customerInfo.firstName} ${bookingSession.customerInfo.lastName}`,
        phone: bookingSession.customerInfo.phone
      });

      const session = await this.stripe.checkout.sessions.create({
        customer: customer.id,
        payment_method_types: ['card', 'twint'],
        line_items: [
          {
            price_data: {
              currency: 'chf',
              product_data: {
                name: bookingSession.serviceName || 'Salon Service',
                description: `Termin am ${SwissTimeUtils.formatDateTime(bookingSession.startTime)} mit ${bookingSession.staffName}`,
                images: bookingSession.serviceImageUrl ? [bookingSession.serviceImageUrl] : [],
                metadata: {
                  service_id: bookingSession.serviceId,
                  staff_id: bookingSession.staffId,
                  booking_session_id: bookingSession.id
                }
              },
              unit_amount: amountInRappen, // Amount in Rappen (CHF * 100)
              tax_behavior: 'inclusive'
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: successUrl,
        cancel_url: cancelUrl,
        expires_at: Math.floor(bookingSession.expiresAt.getTime() / 1000), // Expires in 15 minutes
        automatic_tax: {
          enabled: true,
        },
        customer_update: {
          address: 'auto',
          name: 'auto'
        },
        phone_number_collection: {
          enabled: true,
        },
        metadata: {
          booking_session_id: bookingSession.id,
          service_id: bookingSession.serviceId,
          staff_id: bookingSession.staffId,
          start_time: bookingSession.startTime.toISOString(),
          end_time: bookingSession.endTime.toISOString(),
          customer_email: customerEmail,
          customer_phone: bookingSession.customerInfo.phone,
          idempotency_key: bookingSession.id // For webhook idempotency
        },
        locale: 'de',
        billing_address_collection: 'auto',
        shipping_address_collection: {
          allowed_countries: ['CH'] // Only Switzerland
        }
      });

      if (!session.url) {
        throw new Error('Failed to create Stripe checkout session URL');
      }

      return {
        sessionId: session.id,
        url: session.url
      };
    } catch (error) {
      console.error('Stripe checkout session creation failed:', error);
      throw new Error('Failed to create payment session');
    }
  }

  /**
   * Create a PaymentIntent for immediate payment processing
   */
  async createPaymentIntent({
    amount,
    currency = 'chf',
    customerEmail,
    bookingSessionId,
    description
  }: {
    amount: number; // Amount in CHF (will be converted to Rappen)
    currency?: string;
    customerEmail: string;
    bookingSessionId: string;
    description: string;
  }): Promise<{ clientSecret: string; paymentIntentId: string }> {
    try {
      // Convert CHF to Rappen
      const amountInRappen = SwissTimeUtils.chfToRappen(amount);

      const customer = await this.findOrCreateCustomer({
        email: customerEmail,
        name: '', // Will be updated later
        phone: ''
      });

      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: amountInRappen,
        currency,
        customer: customer.id,
        description,
        automatic_payment_methods: {
          enabled: true,
        },
        metadata: {
          booking_session_id: bookingSessionId,
          idempotency_key: bookingSessionId
        }
      });

      return {
        clientSecret: paymentIntent.client_secret!,
        paymentIntentId: paymentIntent.id
      };
    } catch (error) {
      console.error('PaymentIntent creation failed:', error);
      throw new Error('Failed to create payment intent');
    }
  }

  /**
   * Find existing customer or create new one
   */
  private async findOrCreateCustomer({
    email,
    name,
    phone
  }: {
    email: string;
    name: string;
    phone: string;
  }): Promise<Stripe.Customer> {
    try {
      // Search for existing customer
      const existingCustomers = await this.stripe.customers.list({
        email,
        limit: 1
      });

      if (existingCustomers.data.length > 0) {
        const customer = existingCustomers.data[0];

        // Update customer info if needed
        if (customer.name !== name || customer.phone !== phone) {
          return await this.stripe.customers.update(customer.id, {
            name: name || undefined,
            phone: phone || undefined
          });
        }

        return customer;
      }

      // Create new customer
      return await this.stripe.customers.create({
        email,
        name: name || undefined,
        phone: phone || undefined,
        metadata: {
          created_via: 'salon_booking_system',
          created_at: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Customer creation/retrieval failed:', error);
      throw new Error('Failed to handle customer');
    }
  }

  /**
   * Retrieve checkout session details
   */
  async getCheckoutSession(sessionId: string): Promise<Stripe.Checkout.Session> {
    try {
      return await this.stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['customer', 'payment_intent']
      });
    } catch (error) {
      console.error('Failed to retrieve checkout session:', error);
      throw new Error('Failed to retrieve payment session');
    }
  }

  /**
   * Process successful payment and create booking
   */
  async processSuccessfulPayment(sessionId: string): Promise<{ bookingId: string }> {
    try {
      const session = await this.getCheckoutSession(sessionId);
      const supabase = createServerClient();

      if (session.payment_status !== 'paid') {
        throw new Error('Payment not completed');
      }

      const bookingSessionId = session.metadata?.booking_session_id;
      if (!bookingSessionId) {
        throw new Error('Invalid booking session');
      }

      // Check if booking already exists (idempotency)
      const { data: existingBooking } = await supabase
        .from('bookings')
        .select('id')
        .eq('stripe_payment_id', session.payment_intent as string)
        .single();

      if (existingBooking) {
        return { bookingId: existingBooking.id };
      }

      // Create booking record
      const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
          id: bookingSessionId,
          service_id: session.metadata?.service_id!,
          staff_id: session.metadata?.staff_id!,
          customer_email: session.metadata?.customer_email!,
          customer_phone: session.metadata?.customer_phone!,
          customer_name: (session.customer as Stripe.Customer)?.name || 'Unknown',
          start_time: session.metadata?.start_time!,
          end_time: session.metadata?.end_time!,
          status: 'CONFIRMED',
          total_price: SwissTimeUtils.rappenToChf(session.amount_total || 0),
          payment_status: 'PAID',
          payment_provider: 'STRIPE',
          stripe_payment_id: session.payment_intent as string,
          stripe_customer_id: session.customer as string,
          created_at: new Date().toISOString(),
          notes: 'Online payment via Stripe'
        })
        .select('id')
        .single();

      if (bookingError) {
        console.error('Failed to create booking:', bookingError);
        throw new Error('Failed to create booking record');
      }

      // Update payment record
      await supabase
        .from('payments')
        .insert({
          id: crypto.randomUUID(),
          booking_id: booking.id,
          amount: SwissTimeUtils.rappenToChf(session.amount_total || 0),
          currency: 'CHF',
          provider: 'STRIPE',
          provider_payment_id: session.payment_intent as string,
          status: 'COMPLETED',
          processed_at: new Date().toISOString()
        });

      return { bookingId: booking.id };
    } catch (error) {
      console.error('Payment processing failed:', error);
      throw new Error('Failed to process payment');
    }
  }

  /**
   * Handle webhook events with idempotency
   */
  async handleWebhook(
    rawBody: string | Buffer,
    signature: string
  ): Promise<{ handled: boolean; eventType: string }> {
    try {
      if (!process.env.STRIPE_WEBHOOK_SECRET) {
        throw new Error('STRIPE_WEBHOOK_SECRET is required');
      }

      const event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );

      // Check idempotency
      const supabase = createServerClient();
      const { data: existingEvent } = await supabase
        .from('webhook_events')
        .select('id')
        .eq('provider', 'STRIPE')
        .eq('event_id', event.id)
        .single();

      if (existingEvent) {
        return { handled: false, eventType: event.type };
      }

      // Log webhook event
      await supabase
        .from('webhook_events')
        .insert({
          id: crypto.randomUUID(),
          provider: 'STRIPE',
          event_id: event.id,
          event_type: event.type,
          processed_at: new Date().toISOString(),
          data: event.data
        });

      switch (event.type) {
        case 'checkout.session.completed':
          await this.handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
          break;

        case 'payment_intent.succeeded':
          await this.handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
          break;

        case 'payment_intent.payment_failed':
          await this.handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
          break;

        case 'invoice.payment_succeeded':
          // Handle subscription payments if needed
          break;

        default:
          console.log(`Unhandled event type: ${event.type}`);
      }

      return { handled: true, eventType: event.type };
    } catch (error) {
      console.error('Webhook processing failed:', error);
      throw new Error('Failed to process webhook');
    }
  }

  /**
   * Handle successful checkout completion
   */
  private async handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    try {
      await this.processSuccessfulPayment(session.id);
      console.log(`Booking confirmed for session: ${session.id}`);
    } catch (error) {
      console.error('Failed to handle checkout completion:', error);
    }
  }

  /**
   * Handle successful payment
   */
  private async handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
    try {
      const supabase = createServerClient();

      await supabase
        .from('payments')
        .update({
          status: 'COMPLETED',
          processed_at: new Date().toISOString()
        })
        .eq('provider_payment_id', paymentIntent.id);

      console.log(`Payment succeeded: ${paymentIntent.id}`);
    } catch (error) {
      console.error('Failed to handle payment success:', error);
    }
  }

  /**
   * Handle failed payment
   */
  private async handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
    try {
      const supabase = createServerClient();

      await supabase
        .from('payments')
        .update({
          status: 'FAILED',
          processed_at: new Date().toISOString()
        })
        .eq('provider_payment_id', paymentIntent.id);

      // Cancel associated booking if exists
      await supabase
        .from('bookings')
        .update({
          status: 'CANCELLED',
          updated_at: new Date().toISOString()
        })
        .eq('stripe_payment_id', paymentIntent.id);

      console.log(`Payment failed: ${paymentIntent.id}`);
    } catch (error) {
      console.error('Failed to handle payment failure:', error);
    }
  }

  /**
   * Refund a payment
   */
  async refundPayment(
    paymentIntentId: string,
    amount?: number,
    reason?: string
  ): Promise<{ refundId: string; status: string }> {
    try {
      const refundAmount = amount ? SwissTimeUtils.chfToRappen(amount) : undefined;

      const refund = await this.stripe.refunds.create({
        payment_intent: paymentIntentId,
        amount: refundAmount,
        reason: reason as Stripe.RefundCreateParams.Reason || 'requested_by_customer',
        metadata: {
          refund_requested_at: new Date().toISOString()
        }
      });

      // Update payment record
      const supabase = createServerClient();
      await supabase
        .from('payments')
        .update({
          status: refund.status === 'succeeded' ? 'REFUNDED' : 'REFUND_PENDING',
          updated_at: new Date().toISOString()
        })
        .eq('provider_payment_id', paymentIntentId);

      return {
        refundId: refund.id,
        status: refund.status
      };
    } catch (error) {
      console.error('Refund failed:', error);
      throw new Error('Failed to process refund');
    }
  }

  /**
   * Get payment status
   */
  async getPaymentStatus(paymentIntentId: string): Promise<{
    status: string;
    amount: number;
    currency: string;
  }> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentIntentId);

      return {
        status: paymentIntent.status,
        amount: SwissTimeUtils.rappenToChf(paymentIntent.amount),
        currency: paymentIntent.currency.toUpperCase()
      };
    } catch (error) {
      console.error('Failed to get payment status:', error);
      throw new Error('Failed to retrieve payment status');
    }
  }
}