// Comprehensive Zod Validation Schemas for Salon Excellence
import { z } from 'zod';

// Custom validators for Swiss-specific formats
const swissPhoneSchema = z.string().regex(
  /^(\+41|0041|0)?[1-9]\d{1,2}\d{3}\d{2}\d{2}$/,
  'Ungültige Schweizer Telefonnummer. Format: +41 79 123 45 67'
);

const swissPostalCodeSchema = z.string().regex(
  /^\d{4}$/,
  'Ungültige Postleitzahl. Schweizer Format: 1234'
);

// CHF amount validation (in Rappen for Stripe, CHF for SumUp)
const chfAmountSchema = z.number()
  .int('Betrag muss in Rappen sein')
  .min(100, 'Mindestbetrag CHF 1.00')
  .max(1000000, 'Maximalbetrag CHF 10000.00');

const chfDecimalSchema = z.number()
  .min(1.00, 'Mindestbetrag CHF 1.00')
  .max(10000.00, 'Maximalbetrag CHF 10000.00')
  .refine(val => Number((val * 100).toFixed(0)) / 100 === val, 'Betrag darf nur 2 Dezimalstellen haben');

// Enhanced email validation with Swiss domains priority
const emailSchema = z.string()
  .email('Ungültige E-Mail-Adresse')
  .min(5, 'E-Mail-Adresse zu kurz')
  .max(254, 'E-Mail-Adresse zu lang')
  .refine((email) => {
    // Block disposable emails
    const disposablePatterns = ['tempmail', 'guerrillamail', '10minutemail', 'mailinator', 'throwaway'];
    const domain = email.split('@')[1]?.toLowerCase();
    return !disposablePatterns.some(pattern => domain?.includes(pattern));
  }, 'Temporäre E-Mail-Adressen sind nicht erlaubt')
  .refine((email) => {
    // Additional validation for common typos
    const domain = email.split('@')[1]?.toLowerCase();
    const commonTypos = ['gmial.com', 'gmai.com', 'yahooo.com', 'outlookk.com'];
    return !commonTypos.includes(domain || '');
  }, 'Bitte überprüfen Sie Ihre E-Mail-Adresse');

// Swiss name validation (allowing umlauts and special characters)
const swissNameSchema = z.string()
  .min(2, 'Mindestens 2 Zeichen')
  .max(50, 'Maximal 50 Zeichen')
  .regex(/^[a-zA-ZäöüÄÖÜß\s\-']+$/, 'Nur Buchstaben, Leerzeichen, Bindestriche und Apostrophe erlaubt');

// Date/Time validation
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Ungültiges Zeitformat (HH:MM)');
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ungültiges Datumsformat (YYYY-MM-DD)');
const datetimeSchema = z.string().datetime('Ungültiges ISO Datum/Zeit Format');

// =============================================================================
// BOOKING FLOW SCHEMAS
// =============================================================================

export const bookingSchemas = {
  // Step 1: Service Selection
  selectService: z.object({
    serviceId: z.string().uuid('Ungültige Service-ID'),
    locationId: z.string().uuid('Ungültige Standort-ID')
  }),

  // Step 2: Staff Selection
  selectStaff: z.object({
    staffId: z.string().uuid('Ungültige Mitarbeiter-ID').or(z.literal('any'))
  }),

  // Step 3: Time Selection
  selectTime: z.object({
    date: dateSchema,
    startTime: datetimeSchema,
    endTime: datetimeSchema
  }).refine((data) => {
    const start = new Date(data.startTime);
    const end = new Date(data.endTime);
    return end > start;
  }, 'Endzeit muss nach Startzeit sein')
  .refine((data) => {
    const start = new Date(data.startTime);
    const now = new Date();
    return start > now;
  }, 'Termin muss in der Zukunft liegen'),

  // Step 4: Customer Details
  customerDetails: z.object({
    firstName: swissNameSchema,
    lastName: swissNameSchema,
    email: emailSchema,
    phone: swissPhoneSchema,
    notes: z.string().max(500, 'Notizen dürfen maximal 500 Zeichen lang sein').optional(),
    marketingConsent: z.boolean().default(false),
    termsAccepted: z.boolean().refine(val => val === true, 'Die Allgemeinen Geschäftsbedingungen müssen akzeptiert werden'),
    paymentMethod: z.enum(['STRIPE', 'SUMUP', 'CASH'], {
      errorMap: () => ({ message: 'Ungültige Zahlungsmethode' })
    }),
    saveDetails: z.boolean().default(false)
  }),

  // Complete booking creation
  createBooking: z.object({
    serviceId: z.string().uuid(),
    staffId: z.string().uuid(),
    startTime: datetimeSchema,
    endTime: datetimeSchema,
    customerDetails: z.object({
      firstName: swissNameSchema,
      lastName: swissNameSchema,
      email: emailSchema,
      phone: swissPhoneSchema,
      notes: z.string().max(500).optional()
    }),
    paymentMethod: z.enum(['STRIPE', 'SUMUP', 'CASH']),
    acceptedTerms: z.boolean().refine(val => val === true),
    marketingConsent: z.boolean().default(false)
  })
};

// =============================================================================
// PAYMENT SCHEMAS
// =============================================================================

export const paymentSchemas = {
  // Stripe Checkout Session
  stripeCheckout: z.object({
    appointmentId: z.string().uuid('Ungültige Termin-ID'),
    amount: chfAmountSchema,
    successUrl: z.string().url('Ungültige Success-URL'),
    cancelUrl: z.string().url('Ungültige Cancel-URL'),
    customerEmail: emailSchema,
    metadata: z.record(z.string()).default({})
  }),

  // SumUp Payment
  sumupPayment: z.object({
    appointmentId: z.string().uuid('Ungültige Termin-ID'),
    amount: chfDecimalSchema, // SumUp uses CHF, not Rappen
    description: z.string().min(1).max(100, 'Beschreibung maximal 100 Zeichen'),
    returnUrl: z.string().url('Ungültige Return-URL')
  }),

  // Refund Request
  refund: z.object({
    transactionId: z.string().min(1, 'Transaktions-ID erforderlich'),
    amount: chfAmountSchema.optional(), // Partial refund amount in Rappen
    reason: z.enum(['requested_by_customer', 'duplicate', 'fraudulent', 'other'], {
      errorMap: () => ({ message: 'Ungültiger Erstattungsgrund' })
    }),
    notes: z.string().max(500, 'Notizen maximal 500 Zeichen').optional()
  }),

  // Payment verification
  verifyPayment: z.object({
    sessionId: z.string().min(1, 'Session-ID erforderlich'),
    provider: z.enum(['STRIPE', 'SUMUP'])
  })
};

// =============================================================================
// ADMIN SCHEMAS
// =============================================================================

export const adminSchemas = {
  // Create Staff Member
  createStaff: z.object({
    email: emailSchema,
    fullName: z.string().min(3, 'Mindestens 3 Zeichen').max(100, 'Maximal 100 Zeichen'),
    title: z.string().max(50).optional(),
    locationId: z.string().uuid('Ungültige Standort-ID'),
    commissionRate: z.number().min(0, 'Mindestens 0%').max(100, 'Maximal 100%').optional(),
    specializations: z.array(z.string().min(1)).max(10, 'Maximal 10 Spezialisierungen'),
    isBookableOnline: z.boolean().default(true),
    acceptsWalkIns: z.boolean().default(true),
    colorCode: z.string().regex(/^#[0-9A-F]{6}$/i, 'Ungültiger Farbcode (Format: #RRGGBB)').optional()
  }),

  // Update Staff Availability
  updateAvailability: z.object({
    staffId: z.string().uuid('Ungültige Mitarbeiter-ID'),
    blocks: z.array(z.object({
      dayOfWeek: z.number().min(0, 'Wochentag 0-6').max(6, 'Wochentag 0-6').optional(),
      startDate: dateSchema.optional(),
      endDate: dateSchema.optional(),
      startTime: timeSchema,
      endTime: timeSchema,
      isRecurring: z.boolean()
    }).refine((block) => {
      if (block.startTime >= block.endTime) {
        return false;
      }
      return true;
    }, 'Endzeit muss nach Startzeit sein'))
    .min(1, 'Mindestens ein Verfügbarkeitsblock erforderlich')
  }),

  // Create Service
  createService: z.object({
    name: z.string().min(3, 'Mindestens 3 Zeichen').max(100, 'Maximal 100 Zeichen'),
    description: z.string().max(1000, 'Maximal 1000 Zeichen').optional(),
    shortDescription: z.string().max(200, 'Maximal 200 Zeichen').optional(),
    locationId: z.string().uuid('Ungültige Standort-ID'),
    categoryId: z.string().uuid().optional(),
    durationMinutes: z.number().min(15, 'Mindestens 15 Minuten').max(480, 'Maximal 8 Stunden'),
    bufferMinutes: z.number().min(0, 'Mindestens 0 Minuten').max(60, 'Maximal 60 Minuten').default(15),
    price: chfDecimalSchema,
    depositAmount: chfDecimalSchema.optional(),
    maxAdvanceBookingDays: z.number().min(1).max(365).default(90),
    minAdvanceBookingHours: z.number().min(0).max(168).default(24),
    cancellationDeadlineHours: z.number().min(0).max(168).default(24),
    requiresConsultation: z.boolean().default(false)
  }),

  // Analytics Report Query
  reportQuery: z.object({
    startDate: dateSchema,
    endDate: dateSchema,
    groupBy: z.enum(['day', 'week', 'month'], {
      errorMap: () => ({ message: 'Ungültige Gruppierung' })
    }),
    metrics: z.array(z.enum(['revenue', 'bookings', 'utilization', 'cancellations', 'new_customers']))
      .min(1, 'Mindestens eine Metrik auswählen'),
    filters: z.object({
      locationId: z.string().uuid().optional(),
      staffId: z.string().uuid().optional(),
      serviceId: z.string().uuid().optional()
    }).optional()
  }).refine((query) => {
    const start = new Date(query.startDate);
    const end = new Date(query.endDate);
    return end >= start;
  }, 'Enddatum muss nach oder gleich Startdatum sein')
};

// =============================================================================
// API SCHEMAS
// =============================================================================

export const apiSchemas = {
  // Slot Engine Request
  slotsRequest: z.object({
    serviceId: z.string().uuid('Ungültige Service-ID'),
    date: dateSchema,
    staffId: z.string().uuid().optional(),
    locationId: z.string().uuid('Ungültige Standort-ID')
  }),

  // Contact Form
  contactForm: z.object({
    name: swissNameSchema,
    email: emailSchema,
    phone: swissPhoneSchema.optional(),
    subject: z.string().min(5, 'Mindestens 5 Zeichen').max(100, 'Maximal 100 Zeichen'),
    message: z.string().min(10, 'Mindestens 10 Zeichen').max(1000, 'Maximal 1000 Zeichen'),
    consent: z.boolean().refine(val => val === true, 'Einverständnis zur Kontaktaufnahme erforderlich'),
    honeypot: z.string().max(0, 'Bot-Schutz ausgelöst').optional() // Anti-spam
  }),

  // Newsletter Subscription
  newsletter: z.object({
    email: emailSchema,
    firstName: swissNameSchema.optional(),
    consent: z.boolean().refine(val => val === true, 'Einverständnis für Newsletter erforderlich')
  })
};

// =============================================================================
// USER PORTAL SCHEMAS
// =============================================================================

export const portalSchemas = {
  // Update Profile
  updateProfile: z.object({
    fullName: swissNameSchema.optional(),
    phone: swissPhoneSchema.optional(),
    language: z.enum(['de-CH', 'fr-CH', 'it-CH', 'en']).optional(),
    notificationPreferences: z.object({
      email: z.boolean(),
      sms: z.boolean(),
      marketing: z.boolean(),
      reminders: z.boolean()
    }).optional()
  }),

  // Cancel Appointment
  cancelAppointment: z.object({
    appointmentId: z.string().uuid('Ungültige Termin-ID'),
    reason: z.enum(['personal', 'illness', 'schedule_conflict', 'other']).optional(),
    notes: z.string().max(500, 'Notizen maximal 500 Zeichen').optional()
  }),

  // Reschedule Appointment
  rescheduleAppointment: z.object({
    appointmentId: z.string().uuid('Ungültige Termin-ID'),
    newStartTime: datetimeSchema,
    newEndTime: datetimeSchema,
    newStaffId: z.string().uuid().optional(),
    reason: z.string().max(500).optional()
  }).refine((data) => {
    const start = new Date(data.newStartTime);
    const end = new Date(data.newEndTime);
    const now = new Date();
    return end > start && start > now;
  }, 'Ungültige neue Terminzeit'),

  // Data Export Request (GDPR)
  dataExport: z.object({
    format: z.enum(['JSON', 'CSV', 'PDF'], {
      errorMap: () => ({ message: 'Ungültiges Exportformat' })
    }),
    includeHistory: z.boolean().default(true),
    includePayments: z.boolean().default(true)
  })
};

// =============================================================================
// WEBHOOK SCHEMAS
// =============================================================================

export const webhookSchemas = {
  // Stripe Webhook Event
  stripeWebhook: z.object({
    id: z.string(),
    type: z.string(),
    data: z.object({
      object: z.record(z.unknown())
    }),
    created: z.number(),
    livemode: z.boolean(),
    api_version: z.string().optional(),
    request: z.object({
      id: z.string().nullable(),
      idempotency_key: z.string().nullable()
    }).optional()
  }),

  // SumUp Webhook/Return
  sumupReturn: z.object({
    checkout_id: z.string().min(1, 'Checkout-ID erforderlich'),
    status: z.enum(['PAID', 'FAILED', 'PENDING', 'CANCELLED']).optional()
  })
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

// Convert CHF to Rappen (for Stripe)
export const chfToRappen = (chf: number): number => Math.round(chf * 100);

// Convert Rappen to CHF
export const rappenToChf = (rappen: number): number => Math.round(rappen) / 100;

// Validate Swiss phone number and format
export const formatSwissPhone = (phone: string): string => {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('41')) {
    return `+${cleaned}`;
  }
  if (cleaned.startsWith('0')) {
    return `+41${cleaned.slice(1)}`;
  }
  return `+41${cleaned}`;
};

// Type guards for runtime validation
export const isValidEmail = (email: unknown): email is string => {
  return emailSchema.safeParse(email).success;
};

export const isValidSwissPhone = (phone: unknown): phone is string => {
  return swissPhoneSchema.safeParse(phone).success;
};

export const isValidUUID = (id: unknown): id is string => {
  return z.string().uuid().safeParse(id).success;
};

// Schema validation helper
export const validateWithSchema = <T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; error: string; details: Array<{ field: string; message: string }> } => {
  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  const details = result.error.issues.map(issue => ({
    field: issue.path.join('.'),
    message: issue.message
  }));

  return {
    success: false,
    error: 'Validierung fehlgeschlagen',
    details
  };
};