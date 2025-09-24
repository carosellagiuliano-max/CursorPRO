// Database Types - Complete Type Definitions for Salon Excellence

export type UserRole = 'ADMIN' | 'STAFF' | 'CUSTOMER';
export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type PaymentStatus = 'UNPAID' | 'PAID' | 'REFUNDED' | 'PARTIAL' | 'FAILED';
export type PaymentProvider = 'STRIPE' | 'SUMUP' | 'CASH' | 'INVOICE';
export type CmsStatus = 'draft' | 'published' | 'archived';
export type NotificationChannel = 'EMAIL' | 'SMS' | 'PUSH';
export type ResourceType = 'ROOM' | 'EQUIPMENT' | 'CONSUMABLE';

// Core Database Tables
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, 'id' | 'created_at' | 'updated_at'> & {
          id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Profile, 'id'>>;
      };
      customers: {
        Row: Customer;
        Insert: Omit<Customer, 'id' | 'created_at'>;
        Update: Partial<Omit<Customer, 'id'>>;
      };
      locations: {
        Row: Location;
        Insert: Omit<Location, 'id'>;
        Update: Partial<Omit<Location, 'id'>>;
      };
      services: {
        Row: Service;
        Insert: Omit<Service, 'id'>;
        Update: Partial<Omit<Service, 'id'>>;
      };
      staff: {
        Row: Staff;
        Insert: Omit<Staff, 'id' | 'created_at'>;
        Update: Partial<Omit<Staff, 'id'>>;
      };
      appointments: {
        Row: Appointment;
        Insert: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Appointment, 'id'>>;
      };
      payment_transactions: {
        Row: PaymentTransaction;
        Insert: Omit<PaymentTransaction, 'id' | 'created_at'>;
        Update: Partial<Omit<PaymentTransaction, 'id'>>;
      };
      webhook_events: {
        Row: WebhookEvent;
        Insert: Omit<WebhookEvent, 'id' | 'created_at'>;
        Update: Partial<Omit<WebhookEvent, 'id'>>;
      };
      resources: {
        Row: Resource;
        Insert: Omit<Resource, 'id'>;
        Update: Partial<Omit<Resource, 'id'>>;
      };
      availability_blocks: {
        Row: AvailabilityBlock;
        Insert: Omit<AvailabilityBlock, 'id' | 'created_at'>;
        Update: Partial<Omit<AvailabilityBlock, 'id'>>;
      };
      analytics_events: {
        Row: AnalyticsEvent;
        Insert: Omit<AnalyticsEvent, 'id' | 'created_at'>;
        Update: Partial<Omit<AnalyticsEvent, 'id'>>;
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      user_role: UserRole;
      appointment_status: AppointmentStatus;
      payment_status: PaymentStatus;
      payment_provider: PaymentProvider;
      cms_status: CmsStatus;
      notification_channel: NotificationChannel;
      resource_type: ResourceType;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

// Core Entity Interfaces
export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone?: string;
  email: string;
  avatar_url?: string;
  language: string;
  timezone: string;
  notification_preferences: NotificationPreferences;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push?: boolean;
  marketing?: boolean;
  reminders?: boolean;
}

export interface Customer {
  id: string;
  profile_id: string;
  stripe_customer_id?: string;
  sumup_customer_id?: string;
  birthday?: string;
  notes?: string;
  tags?: string[];
  loyalty_points: number;
  total_spent: number;
  visit_count: number;
  last_visit_date?: string;
  preferred_staff_id?: string;
  marketing_consent: boolean;
  data_retention_consent: boolean;
  created_at: string;

  // Relations
  profile?: Profile;
  preferred_staff?: Staff;
}

export interface Location {
  id: string;
  name: string;
  slug: string;
  address: string;
  city: string;
  postal_code: string;
  kanton: string;
  country: string;
  phone?: string;
  email?: string;
  coordinates?: [number, number];
  opening_hours: OpeningHours;
  holiday_rules?: Record<string, unknown>;
  settings: Record<string, unknown>;
  is_active: boolean;
}

export interface OpeningHours {
  monday?: DayHours;
  tuesday?: DayHours;
  wednesday?: DayHours;
  thursday?: DayHours;
  friday?: DayHours;
  saturday?: DayHours;
  sunday?: DayHours;
}

export interface DayHours {
  open?: string;
  close?: string;
  closed?: boolean;
  breaks?: Array<{ start: string; end: string }>;
}

export interface Service {
  id: string;
  location_id: string;
  category_id?: string;
  name: string;
  slug: string;
  description?: string;
  short_description?: string;
  duration_minutes: number;
  buffer_minutes: number;
  price: number;
  deposit_amount?: number;
  max_advance_booking_days: number;
  min_advance_booking_hours: number;
  cancellation_deadline_hours: number;
  requires_consultation: boolean;
  is_active: boolean;
  sort_order: number;
  images?: string[];
  metadata: Record<string, unknown>;

  // Relations
  location?: Location;
  category?: ServiceCategory;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sort_order: number;
  is_active: boolean;
}

export interface Staff {
  id: string;
  profile_id: string;
  location_id: string;
  employee_id?: string;
  title?: string;
  bio?: string;
  specializations?: string[];
  commission_rate?: number;
  color_code?: string;
  booking_url?: string;
  is_bookable_online: boolean;
  accepts_walk_ins: boolean;
  sort_order: number;
  images?: string[];
  social_links?: Record<string, string>;
  created_at: string;

  // Relations
  profile?: Profile;
  location?: Location;
}

export interface AvailabilityBlock {
  id: string;
  staff_id: string;
  day_of_week?: number;
  start_date?: string;
  end_date?: string;
  start_time: string;
  end_time: string;
  is_recurring: boolean;
  created_at: string;

  // Relations
  staff?: Staff;
}

export interface Appointment {
  id: string;
  customer_id: string;
  staff_id: string;
  service_id: string;
  location_id: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  payment_status: PaymentStatus;
  payment_provider?: PaymentProvider;
  stripe_session_id?: string;
  stripe_payment_intent_id?: string;
  sumup_checkout_id?: string;
  sumup_transaction_id?: string;
  price: number;
  deposit_paid: number;
  discount_amount: number;
  discount_code?: string;
  tax_amount?: number;
  total_amount: number;
  notes?: string;
  internal_notes?: string;
  reminder_sent_at?: string;
  checked_in_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
  rescheduled_from?: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;

  // Relations
  customer?: Customer;
  staff?: Staff;
  service?: Service;
  location?: Location;
}

export interface PaymentTransaction {
  id: string;
  appointment_id?: string;
  invoice_id?: string;
  provider: PaymentProvider;
  provider_transaction_id?: string;
  type: string;
  amount: number;
  currency: string;
  status: string;
  provider_response?: Record<string, unknown>;
  idempotency_key?: string;
  processed_at?: string;
  created_at: string;

  // Relations
  appointment?: Appointment;
}

export interface WebhookEvent {
  id: string;
  provider: string;
  event_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  processed: boolean;
  processed_at?: string;
  error_message?: string;
  retry_count: number;
  created_at: string;
}

export interface Resource {
  id: string;
  location_id: string;
  type: ResourceType;
  name: string;
  capacity: number;
  is_shareable: boolean;
  maintenance_schedule?: Record<string, unknown>;
  is_active: boolean;

  // Relations
  location?: Location;
}

export interface AnalyticsEvent {
  id: string;
  user_id?: string;
  session_id?: string;
  event_name: string;
  event_category?: string;
  properties: Record<string, unknown>;
  user_agent?: string;
  ip_address?: string;
  created_at: string;
}

// Frontend-specific types
export interface TimeSlot {
  start: string;
  end: string;
  staffId: string;
  available: boolean;
  reason?: 'booked' | 'break' | 'holiday' | 'off' | 'resource_unavailable';
  price?: number;
}

export interface BookingSession {
  id: string;
  service?: Service;
  staff?: Staff;
  slot?: TimeSlot;
  customerDetails?: CustomerDetails;
  paymentMethod?: PaymentProvider;
  currentStep: BookingStep;
  completedSteps: Set<BookingStep>;
}

export type BookingStep =
  | 'SELECT_SERVICE'
  | 'SELECT_STAFF'
  | 'SELECT_TIME'
  | 'ENTER_DETAILS'
  | 'PROCESSING_PAYMENT'
  | 'COMPLETED'
  | 'ERROR';

export interface CustomerDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  notes?: string;
  marketingConsent: boolean;
  termsAccepted: boolean;
  paymentMethod: PaymentProvider;
  saveDetails: boolean;
}

// API Response Types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Slot Engine Types
export interface SlotRequest {
  serviceId: string;
  date: string;
  staffId?: string;
  locationId: string;
}

export interface SlotResponse {
  slots: TimeSlot[];
  date: string;
  serviceId: string;
  staffId?: string;
}

// Payment Types
export interface StripeCheckoutRequest {
  appointmentId: string;
  amount: number; // in Rappen
  successUrl: string;
  cancelUrl: string;
  customerEmail: string;
  metadata: Record<string, string>;
}

export interface SumUpPaymentRequest {
  appointmentId: string;
  amount: number; // in CHF
  description: string;
  returnUrl: string;
}

// Error Types
export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

export interface ApiError {
  code: string;
  message: string;
  details?: ValidationError[];
  statusCode: number;
}