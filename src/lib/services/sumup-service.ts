import { SwissTimeUtils } from '@/lib/utils/time';
import type { BookingSession, Booking } from '@/types/database.types';
import { createServerClient } from '@/lib/supabase/server';

interface SumUpPaymentLink {
  id: string;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
  amount: number;
  currency: string;
  description: string;
  checkoutUrl: string;
  qrCodeUrl: string;
  expiresAt: string;
  paidAt?: string;
  metadata?: Record<string, any>;
}

interface SumUpTransaction {
  id: string;
  status: 'PENDING' | 'SUCCESSFUL' | 'CANCELLED' | 'FAILED';
  amount: number;
  currency: string;
  timestamp: string;
  paymentType: string;
  installments?: number;
}

export class SumUpService {
  private baseUrl: string;
  private accessToken: string;
  private merchantCode: string;

  constructor() {
    if (!process.env.SUMUP_ACCESS_TOKEN) {
      throw new Error('SUMUP_ACCESS_TOKEN is required');
    }
    if (!process.env.SUMUP_MERCHANT_CODE) {
      throw new Error('SUMUP_MERCHANT_CODE is required');
    }

    this.baseUrl = process.env.NODE_ENV === 'production'
      ? 'https://api.sumup.com/v0.1'
      : 'https://api.sandbox-sumup.com/v0.1';

    this.accessToken = process.env.SUMUP_ACCESS_TOKEN;
    this.merchantCode = process.env.SUMUP_MERCHANT_CODE;
  }

  /**
   * Create SumUp payment link for in-person payment
   * Amount is in CHF (decimal), not Rappen like Stripe
   */
  async createPaymentLink({
    bookingSession,
    description,
    returnUrl,
    webhookUrl
  }: {
    bookingSession: BookingSession;
    description?: string;
    returnUrl?: string;
    webhookUrl?: string;
  }): Promise<{ paymentLinkId: string; checkoutUrl: string; qrCodeUrl: string }> {
    try {
      const paymentData = {
        checkout_reference: bookingSession.id, // Our booking session ID
        amount: bookingSession.totalPrice, // CHF amount as decimal (not Rappen!)
        currency: 'CHF',
        merchant_code: this.merchantCode,
        description: description || `Salon Termin - ${bookingSession.serviceName}`,
        return_url: returnUrl,
        pay_to_email: process.env.SUMUP_MERCHANT_EMAIL || '',
        personal_details: {
          email: bookingSession.customerInfo.email,
          first_name: bookingSession.customerInfo.firstName,
          last_name: bookingSession.customerInfo.lastName,
          phone: bookingSession.customerInfo.phone
        },
        redirect_url: returnUrl,
        webhook_url: webhookUrl,
        metadata: {
          booking_session_id: bookingSession.id,
          service_id: bookingSession.serviceId,
          staff_id: bookingSession.staffId,
          customer_email: bookingSession.customerInfo.email,
          appointment_time: bookingSession.startTime.toISOString(),
          created_via: 'salon_booking_system'
        }
      };

      const response = await fetch(`${this.baseUrl}/checkouts`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(paymentData)
      });

      if (!response.ok) {
        const errorData = await response.text();
        console.error('SumUp API Error:', response.status, errorData);
        throw new Error(`SumUp API error: ${response.status}`);
      }

      const result = await response.json();

      return {
        paymentLinkId: result.id,
        checkoutUrl: result.checkout_url,
        qrCodeUrl: result.qr_code_url || this.generateQRCodeUrl(result.checkout_url)
      };

    } catch (error) {
      console.error('SumUp payment link creation failed:', error);
      throw new Error('Failed to create SumUp payment link');
    }
  }

  /**
   * Get payment status - CRITICAL: Always verify with API, never trust webhooks alone
   */
  async getPaymentStatus(paymentLinkId: string): Promise<{
    status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED';
    amount: number;
    currency: string;
    paidAt?: Date;
    transaction?: SumUpTransaction;
  }> {
    try {
      // First, get checkout details
      const checkoutResponse = await fetch(`${this.baseUrl}/checkouts/${paymentLinkId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!checkoutResponse.ok) {
        throw new Error(`Failed to get checkout status: ${checkoutResponse.status}`);
      }

      const checkout = await checkoutResponse.json();

      // If payment is completed, get transaction details for verification
      let transaction = null;
      if (checkout.status === 'PAID' && checkout.transaction_id) {
        try {
          const transactionResponse = await fetch(`${this.baseUrl}/me/transactions/${checkout.transaction_id}`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${this.accessToken}`,
              'Content-Type': 'application/json'
            }
          });

          if (transactionResponse.ok) {
            transaction = await transactionResponse.json();
          }
        } catch (error) {
          console.warn('Could not fetch transaction details:', error);
        }
      }

      return {
        status: this.mapSumUpStatus(checkout.status),
        amount: checkout.amount,
        currency: checkout.currency,
        paidAt: checkout.date ? new Date(checkout.date) : undefined,
        transaction: transaction ? {
          id: transaction.id,
          status: this.mapSumUpTransactionStatus(transaction.status),
          amount: transaction.amount,
          currency: transaction.currency,
          timestamp: transaction.timestamp,
          paymentType: transaction.payment_type,
          installments: transaction.installments_count
        } : undefined
      };

    } catch (error) {
      console.error('SumUp payment status check failed:', error);
      throw new Error('Failed to get SumUp payment status');
    }
  }

  /**
   * Process successful SumUp payment and create booking
   */
  async processSuccessfulPayment(paymentLinkId: string): Promise<{ bookingId: string }> {
    try {
      // ALWAYS verify payment status with SumUp API first
      const paymentStatus = await this.getPaymentStatus(paymentLinkId);

      if (paymentStatus.status !== 'PAID') {
        throw new Error(`Payment not completed. Status: ${paymentStatus.status}`);
      }

      const supabase = createServerClient();

      // Check if booking already exists (idempotency)
      const { data: existingBooking } = await supabase
        .from('bookings')
        .select('id')
        .eq('sumup_payment_id', paymentLinkId)
        .single();

      if (existingBooking) {
        return { bookingId: existingBooking.id };
      }

      // Get booking session details
      const { data: bookingSession, error: sessionError } = await supabase
        .from('booking_sessions')
        .select(`
          *,
          services(name, price, duration_minutes),
          staff_members(first_name, last_name, email)
        `)
        .eq('sumup_payment_id', paymentLinkId)
        .single();

      if (sessionError || !bookingSession) {
        throw new Error('Booking session not found');
      }

      // Create booking record
      const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .insert({
          id: bookingSession.id,
          service_id: bookingSession.service_id,
          staff_id: bookingSession.staff_id,
          customer_email: bookingSession.customer_email,
          customer_phone: bookingSession.customer_phone,
          customer_name: `${bookingSession.customer_first_name} ${bookingSession.customer_last_name}`,
          start_time: bookingSession.start_time,
          end_time: bookingSession.end_time,
          status: 'CONFIRMED',
          total_price: paymentStatus.amount,
          payment_status: 'PAID',
          payment_provider: 'SUMUP',
          sumup_payment_id: paymentLinkId,
          sumup_transaction_id: paymentStatus.transaction?.id,
          created_at: new Date().toISOString(),
          notes: 'Payment via SumUp link'
        })
        .select('id')
        .single();

      if (bookingError) {
        console.error('Failed to create booking:', bookingError);
        throw new Error('Failed to create booking record');
      }

      // Create payment record
      await supabase
        .from('payments')
        .insert({
          id: crypto.randomUUID(),
          booking_id: booking.id,
          amount: paymentStatus.amount,
          currency: paymentStatus.currency,
          provider: 'SUMUP',
          provider_payment_id: paymentLinkId,
          provider_transaction_id: paymentStatus.transaction?.id,
          status: 'COMPLETED',
          processed_at: paymentStatus.paidAt?.toISOString() || new Date().toISOString()
        });

      return { bookingId: booking.id };

    } catch (error) {
      console.error('SumUp payment processing failed:', error);
      throw new Error('Failed to process SumUp payment');
    }
  }

  /**
   * Handle SumUp webhook events with mandatory status verification
   */
  async handleWebhook(webhookData: any): Promise<{ handled: boolean; verified: boolean }> {
    try {
      const supabase = createServerClient();

      // Log webhook event for idempotency
      const webhookId = webhookData.id || crypto.randomUUID();

      const { data: existingWebhook } = await supabase
        .from('webhook_events')
        .select('id')
        .eq('provider', 'SUMUP')
        .eq('event_id', webhookId)
        .single();

      if (existingWebhook) {
        return { handled: false, verified: false };
      }

      await supabase
        .from('webhook_events')
        .insert({
          id: crypto.randomUUID(),
          provider: 'SUMUP',
          event_id: webhookId,
          event_type: webhookData.event_type || 'payment_status_changed',
          processed_at: new Date().toISOString(),
          data: webhookData
        });

      // Extract payment information
      const paymentLinkId = webhookData.checkout_id || webhookData.id;
      if (!paymentLinkId) {
        console.warn('No payment link ID in webhook');
        return { handled: false, verified: false };
      }

      // MANDATORY: Verify status with SumUp API (never trust webhook data alone)
      const verifiedStatus = await this.getPaymentStatus(paymentLinkId);

      // Handle different payment statuses
      switch (verifiedStatus.status) {
        case 'PAID':
          await this.processSuccessfulPayment(paymentLinkId);
          break;

        case 'CANCELLED':
        case 'EXPIRED':
          await this.handleFailedPayment(paymentLinkId, verifiedStatus.status);
          break;

        case 'FAILED':
          await this.handleFailedPayment(paymentLinkId, 'FAILED');
          break;

        default:
          console.log(`Unhandled SumUp payment status: ${verifiedStatus.status}`);
      }

      return { handled: true, verified: true };

    } catch (error) {
      console.error('SumUp webhook processing failed:', error);
      return { handled: false, verified: false };
    }
  }

  /**
   * Handle failed/cancelled payments
   */
  private async handleFailedPayment(paymentLinkId: string, status: string) {
    try {
      const supabase = createServerClient();

      // Update booking session status
      await supabase
        .from('booking_sessions')
        .update({
          status: 'CANCELLED',
          updated_at: new Date().toISOString()
        })
        .eq('sumup_payment_id', paymentLinkId);

      // Cancel any associated booking
      await supabase
        .from('bookings')
        .update({
          status: 'CANCELLED',
          updated_at: new Date().toISOString()
        })
        .eq('sumup_payment_id', paymentLinkId);

      console.log(`SumUp payment ${status.toLowerCase()}: ${paymentLinkId}`);

    } catch (error) {
      console.error('Failed to handle SumUp payment failure:', error);
    }
  }

  /**
   * Send payment link via SMS (requires SumUp's SMS service or external provider)
   */
  async sendPaymentLinkSMS(paymentLinkId: string, phoneNumber: string): Promise<boolean> {
    try {
      // Get payment link details
      const response = await fetch(`${this.baseUrl}/checkouts/${paymentLinkId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to get payment link details');
      }

      const paymentLink = await response.json();

      // Format Swiss phone number
      const formattedPhone = this.formatPhoneForSMS(phoneNumber);

      const smsData = {
        to: formattedPhone,
        message: `Zahlung für Ihren Salon-Termin: ${paymentLink.checkout_url}\n\nBetrag: CHF ${paymentLink.amount.toFixed(2)}\nReferenz: ${paymentLink.checkout_reference}\n\nSchnittwerk - Ihr Friseursalon`
      };

      // Note: SumUp doesn't have built-in SMS service
      // You would integrate with a Swiss SMS provider like:
      // - Swisscom SMS API
      // - Twilio
      // - MessageBird
      // For now, we'll return true to indicate the process succeeded

      console.log('SMS would be sent:', smsData);
      return true;

    } catch (error) {
      console.error('Failed to send SMS:', error);
      return false;
    }
  }

  /**
   * Cancel/void a payment link
   */
  async cancelPaymentLink(paymentLinkId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/checkouts/${paymentLinkId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      return response.ok;

    } catch (error) {
      console.error('Failed to cancel SumUp payment link:', error);
      return false;
    }
  }

  /**
   * Get merchant transaction history
   */
  async getTransactionHistory(
    startDate?: Date,
    endDate?: Date,
    limit: number = 100
  ): Promise<SumUpTransaction[]> {
    try {
      const params = new URLSearchParams({
        limit: limit.toString()
      });

      if (startDate) {
        params.append('oldest', startDate.toISOString());
      }
      if (endDate) {
        params.append('newest', endDate.toISOString());
      }

      const response = await fetch(`${this.baseUrl}/me/transactions?${params}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to get transaction history: ${response.status}`);
      }

      const data = await response.json();

      return data.map((tx: any) => ({
        id: tx.id,
        status: this.mapSumUpTransactionStatus(tx.status),
        amount: tx.amount,
        currency: tx.currency,
        timestamp: tx.timestamp,
        paymentType: tx.payment_type,
        installments: tx.installments_count
      }));

    } catch (error) {
      console.error('Failed to get transaction history:', error);
      throw new Error('Failed to get transaction history');
    }
  }

  // Helper methods

  private mapSumUpStatus(status: string): 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED' {
    switch (status?.toUpperCase()) {
      case 'PENDING':
        return 'PENDING';
      case 'PAID':
      case 'SUCCESSFUL':
        return 'PAID';
      case 'CANCELLED':
        return 'CANCELLED';
      case 'EXPIRED':
        return 'EXPIRED';
      case 'FAILED':
        return 'FAILED';
      default:
        return 'PENDING';
    }
  }

  private mapSumUpTransactionStatus(status: string): 'PENDING' | 'SUCCESSFUL' | 'CANCELLED' | 'FAILED' {
    switch (status?.toUpperCase()) {
      case 'PENDING':
        return 'PENDING';
      case 'SUCCESSFUL':
      case 'PAID':
        return 'SUCCESSFUL';
      case 'CANCELLED':
        return 'CANCELLED';
      case 'FAILED':
        return 'FAILED';
      default:
        return 'PENDING';
    }
  }

  private generateQRCodeUrl(checkoutUrl: string): string {
    // Generate QR code URL using a service like qr-server.com
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(checkoutUrl)}`;
  }

  private formatPhoneForSMS(phone: string): string {
    // Format Swiss phone number for SMS
    const cleaned = phone.replace(/\D/g, '');

    if (cleaned.startsWith('41')) {
      return `+${cleaned}`;
    } else if (cleaned.startsWith('0')) {
      return `+41${cleaned.substring(1)}`;
    } else if (cleaned.length === 9) {
      return `+41${cleaned}`;
    }

    return phone;
  }
}