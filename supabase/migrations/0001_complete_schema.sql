-- Salon Excellence - Complete Database Schema
-- Migration: 0001_complete_schema
-- Description: Creates complete schema with all tables, constraints, and RLS policies

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create custom types/enums
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('ADMIN', 'STAFF', 'CUSTOMER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE appointment_status AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_status AS ENUM ('UNPAID', 'PAID', 'REFUNDED', 'PARTIAL', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE payment_provider AS ENUM ('STRIPE', 'SUMUP', 'CASH', 'INVOICE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE cms_status AS ENUM ('draft', 'published', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE notification_channel AS ENUM ('EMAIL', 'SMS', 'PUSH');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE resource_type AS ENUM ('ROOM', 'EQUIPMENT', 'CONSUMABLE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- =============================================================================
-- CORE TABLES
-- =============================================================================

-- Profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role user_role NOT NULL DEFAULT 'CUSTOMER',
    full_name TEXT NOT NULL CHECK (length(full_name) >= 3),
    phone TEXT CHECK (phone ~ '^\+41[0-9]{9}$'),
    email TEXT NOT NULL CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$'),
    avatar_url TEXT,
    language TEXT DEFAULT 'de-CH' CHECK (language IN ('de-CH', 'fr-CH', 'it-CH', 'en')),
    timezone TEXT DEFAULT 'Europe/Zurich',
    notification_preferences JSONB DEFAULT '{"email": true, "sms": false, "marketing": false, "reminders": true}'::jsonb,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Indexes for performance
    CONSTRAINT unique_email UNIQUE (email)
);

-- Locations (multi-location support)
CREATE TABLE IF NOT EXISTS locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL CHECK (length(name) >= 3),
    slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9\-]+$'),
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    postal_code TEXT NOT NULL CHECK (postal_code ~ '^\d{4}$'),
    kanton TEXT NOT NULL CHECK (length(kanton) = 2),
    country TEXT DEFAULT 'CH',
    phone TEXT CHECK (phone ~ '^\+41[0-9]{9}$'),
    email TEXT CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$'),
    coordinates POINT, -- For geospatial queries
    opening_hours JSONB NOT NULL DEFAULT '{
        "monday": {"open": "09:00", "close": "18:00"},
        "tuesday": {"open": "09:00", "close": "18:00"},
        "wednesday": {"open": "09:00", "close": "18:00"},
        "thursday": {"open": "09:00", "close": "18:00"},
        "friday": {"open": "09:00", "close": "18:00"},
        "saturday": {"open": "09:00", "close": "15:00"},
        "sunday": {"closed": true}
    }'::jsonb,
    holiday_rules JSONB DEFAULT '{}'::jsonb,
    settings JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Service Categories
CREATE TABLE IF NOT EXISTS service_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL CHECK (length(name) >= 2),
    slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9\-]+$'),
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Services
CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location_id UUID REFERENCES locations(id) ON DELETE CASCADE,
    category_id UUID REFERENCES service_categories(id) ON DELETE SET NULL,
    name TEXT NOT NULL CHECK (length(name) >= 3),
    slug TEXT UNIQUE NOT NULL CHECK (slug ~ '^[a-z0-9\-]+$'),
    description TEXT,
    short_description TEXT CHECK (length(short_description) <= 200),
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes BETWEEN 15 AND 480),
    buffer_minutes INTEGER NOT NULL DEFAULT 15 CHECK (buffer_minutes BETWEEN 0 AND 60),
    price DECIMAL(10,2) NOT NULL CHECK (price >= 1.00 AND price <= 10000.00),
    deposit_amount DECIMAL(10,2) CHECK (deposit_amount >= 0 AND deposit_amount <= price),
    max_advance_booking_days INTEGER DEFAULT 90 CHECK (max_advance_booking_days BETWEEN 1 AND 365),
    min_advance_booking_hours INTEGER DEFAULT 24 CHECK (min_advance_booking_hours BETWEEN 0 AND 168),
    cancellation_deadline_hours INTEGER DEFAULT 24 CHECK (cancellation_deadline_hours BETWEEN 0 AND 168),
    requires_consultation BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    images TEXT[] DEFAULT '{}',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Customers (extended customer data)
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    stripe_customer_id TEXT UNIQUE,
    sumup_customer_id TEXT UNIQUE,
    birthday DATE CHECK (birthday <= CURRENT_DATE),
    notes TEXT CHECK (length(notes) <= 1000),
    tags TEXT[] DEFAULT '{}',
    loyalty_points INTEGER DEFAULT 0 CHECK (loyalty_points >= 0),
    total_spent DECIMAL(10,2) DEFAULT 0 CHECK (total_spent >= 0),
    visit_count INTEGER DEFAULT 0 CHECK (visit_count >= 0),
    last_visit_date DATE CHECK (last_visit_date <= CURRENT_DATE),
    preferred_staff_id UUID, -- Will reference staff(id) after staff table is created
    marketing_consent BOOLEAN DEFAULT false,
    data_retention_consent BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT unique_profile_customer UNIQUE (profile_id)
);

-- Staff
CREATE TABLE IF NOT EXISTS staff (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    employee_id TEXT UNIQUE CHECK (length(employee_id) >= 3),
    title TEXT CHECK (length(title) <= 50),
    bio TEXT CHECK (length(bio) <= 1000),
    specializations TEXT[] DEFAULT '{}',
    commission_rate DECIMAL(5,2) CHECK (commission_rate BETWEEN 0 AND 100),
    color_code TEXT CHECK (color_code ~ '^#[0-9A-F]{6}$'),
    booking_url TEXT UNIQUE CHECK (booking_url ~ '^[a-z0-9\-]+$'),
    is_bookable_online BOOLEAN DEFAULT true,
    accepts_walk_ins BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    images TEXT[] DEFAULT '{}',
    social_links JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT unique_profile_staff UNIQUE (profile_id)
);

-- Add the foreign key constraint for customers.preferred_staff_id now that staff table exists
ALTER TABLE customers ADD CONSTRAINT fk_customers_preferred_staff
    FOREIGN KEY (preferred_staff_id) REFERENCES staff(id) ON DELETE SET NULL;

-- Staff Services (many-to-many with duration override)
CREATE TABLE IF NOT EXISTS staff_services (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    duration_override INTEGER CHECK (duration_override BETWEEN 15 AND 480),
    price_override DECIMAL(10,2) CHECK (price_override BETWEEN 1.00 AND 10000.00),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT unique_staff_service UNIQUE (staff_id, service_id)
);

-- Availability Blocks
CREATE TABLE IF NOT EXISTS availability_blocks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    day_of_week INTEGER CHECK (day_of_week BETWEEN 0 AND 6), -- NULL for one-time blocks
    start_date DATE, -- For one-time or limited-time availability
    end_date DATE,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL CHECK (end_time > start_time),
    is_recurring BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CHECK ((day_of_week IS NOT NULL AND is_recurring = true) OR
           (day_of_week IS NULL AND start_date IS NOT NULL AND is_recurring = false))
);

-- Time Off
CREATE TABLE IF NOT EXISTS time_off (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL CHECK (end_date >= start_date),
    start_time TIME,
    end_time TIME,
    reason TEXT CHECK (length(reason) <= 200),
    is_approved BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Resources (rooms, equipment, etc.)
CREATE TABLE IF NOT EXISTS resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    type resource_type NOT NULL,
    name TEXT NOT NULL CHECK (length(name) >= 2),
    capacity INTEGER DEFAULT 1 CHECK (capacity > 0),
    is_shareable BOOLEAN DEFAULT false,
    maintenance_schedule JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Service Resources (many-to-many)
CREATE TABLE IF NOT EXISTS service_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    quantity_required INTEGER DEFAULT 1 CHECK (quantity_required > 0),
    is_required BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_service_resource UNIQUE (service_id, resource_id)
);

-- =============================================================================
-- APPOINTMENTS TABLE (WITH CRITICAL EXCLUSION CONSTRAINT)
-- =============================================================================

CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL CHECK (end_time > start_time),
    status appointment_status NOT NULL DEFAULT 'PENDING',
    payment_status payment_status NOT NULL DEFAULT 'UNPAID',
    payment_provider payment_provider,

    -- Payment integration fields
    stripe_session_id TEXT UNIQUE,
    stripe_payment_intent_id TEXT UNIQUE,
    sumup_checkout_id TEXT UNIQUE,
    sumup_transaction_id TEXT UNIQUE,

    -- Financial fields
    price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
    deposit_paid DECIMAL(10,2) DEFAULT 0 CHECK (deposit_paid >= 0),
    discount_amount DECIMAL(10,2) DEFAULT 0 CHECK (discount_amount >= 0),
    discount_code TEXT,
    tax_amount DECIMAL(10,2) DEFAULT 0 CHECK (tax_amount >= 0),
    total_amount DECIMAL(10,2) NOT NULL CHECK (total_amount >= 0),

    -- Notes and tracking
    notes TEXT CHECK (length(notes) <= 1000),
    internal_notes TEXT CHECK (length(internal_notes) <= 1000),
    reminder_sent_at TIMESTAMPTZ,
    checked_in_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT CHECK (length(cancellation_reason) <= 500),
    rescheduled_from UUID REFERENCES appointments(id),

    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Business rules
    CHECK (start_time > NOW() OR status != 'PENDING'),
    CHECK (total_amount = price - discount_amount + COALESCE(tax_amount, 0))
);

-- CRITICAL: Prevent double booking with exclusion constraint
ALTER TABLE appointments ADD CONSTRAINT prevent_double_booking
    EXCLUDE USING gist (
        staff_id WITH =,
        tstzrange(start_time, end_time, '[]') WITH &&
    ) WHERE (status IN ('PENDING', 'CONFIRMED'));

-- Appointment Resources (track resource usage)
CREATE TABLE IF NOT EXISTS appointment_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    quantity_used INTEGER DEFAULT 1 CHECK (quantity_used > 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    CONSTRAINT unique_appointment_resource UNIQUE (appointment_id, resource_id)
);

-- =============================================================================
-- PAYMENT & FINANCIAL TABLES
-- =============================================================================

-- Payment Transactions (complete audit trail)
CREATE TABLE IF NOT EXISTS payment_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    appointment_id UUID REFERENCES appointments(id) ON DELETE CASCADE,
    invoice_id UUID, -- For future invoice system
    provider payment_provider NOT NULL,
    provider_transaction_id TEXT UNIQUE,
    type TEXT NOT NULL CHECK (type IN ('payment', 'refund', 'partial_refund', 'chargeback')),
    amount DECIMAL(10,2) NOT NULL,
    currency TEXT DEFAULT 'CHF' CHECK (currency IN ('CHF')),
    status TEXT NOT NULL,
    provider_response JSONB DEFAULT '{}'::jsonb,
    idempotency_key TEXT UNIQUE,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Webhook Events (for idempotency)
CREATE TABLE IF NOT EXISTS webhook_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider TEXT NOT NULL CHECK (provider IN ('stripe', 'sumup', 'resend')),
    event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    processed BOOLEAN DEFAULT false,
    processed_at TIMESTAMPTZ,
    error_message TEXT,
    retry_count INTEGER DEFAULT 0 CHECK (retry_count >= 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- Ensure uniqueness per provider
    CONSTRAINT unique_provider_event UNIQUE (provider, event_id)
);

-- =============================================================================
-- CMS & CONTENT TABLES
-- =============================================================================

-- CMS Blocks
CREATE TABLE IF NOT EXISTS cms_blocks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key TEXT UNIQUE NOT NULL CHECK (key ~ '^[a-z0-9_\-]+$'),
    title TEXT NOT NULL CHECK (length(title) >= 3),
    content TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    status cms_status DEFAULT 'draft',
    language TEXT DEFAULT 'de-CH',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    published_at TIMESTAMPTZ
);

-- =============================================================================
-- ANALYTICS & TRACKING
-- =============================================================================

-- Analytics Events
CREATE TABLE IF NOT EXISTS analytics_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    session_id TEXT,
    event_name TEXT NOT NULL CHECK (length(event_name) >= 2),
    event_category TEXT,
    properties JSONB DEFAULT '{}'::jsonb,
    user_agent TEXT,
    ip_address INET,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- INDEXES FOR PERFORMANCE
-- =============================================================================

-- Profiles
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);

-- Appointments (critical for performance)
CREATE INDEX IF NOT EXISTS idx_appointments_staff_time ON appointments(staff_id, start_time);
CREATE INDEX IF NOT EXISTS idx_appointments_customer ON appointments(customer_id);
CREATE INDEX IF NOT EXISTS idx_appointments_service ON appointments(service_id);
CREATE INDEX IF NOT EXISTS idx_appointments_location ON appointments(location_id);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status) WHERE status IN ('PENDING', 'CONFIRMED');
CREATE INDEX IF NOT EXISTS idx_appointments_payment_status ON appointments(payment_status);
CREATE INDEX IF NOT EXISTS idx_appointments_date_range ON appointments USING btree (start_time, end_time);

-- Services
CREATE INDEX IF NOT EXISTS idx_services_slug ON services(slug);
CREATE INDEX IF NOT EXISTS idx_services_location ON services(location_id);
CREATE INDEX IF NOT EXISTS idx_services_active ON services(is_active) WHERE is_active = true;

-- Staff
CREATE INDEX IF NOT EXISTS idx_staff_location ON staff(location_id);
CREATE INDEX IF NOT EXISTS idx_staff_bookable ON staff(is_bookable_online) WHERE is_bookable_online = true;
CREATE INDEX IF NOT EXISTS idx_staff_booking_url ON staff(booking_url);

-- Customers
CREATE INDEX IF NOT EXISTS idx_customers_profile ON customers(profile_id);
CREATE INDEX IF NOT EXISTS idx_customers_stripe ON customers(stripe_customer_id);

-- Payment Transactions
CREATE INDEX IF NOT EXISTS idx_payment_transactions_appointment ON payment_transactions(appointment_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_provider ON payment_transactions(provider, provider_transaction_id);

-- Webhook Events
CREATE INDEX IF NOT EXISTS idx_webhook_events_unprocessed ON webhook_events(processed, created_at) WHERE processed = false;
CREATE INDEX IF NOT EXISTS idx_webhook_events_provider_event ON webhook_events(provider, event_id);

-- Analytics
CREATE INDEX IF NOT EXISTS idx_analytics_user_event ON analytics_events(user_id, event_name);
CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics_events(created_at);

-- Availability
CREATE INDEX IF NOT EXISTS idx_availability_staff ON availability_blocks(staff_id);
CREATE INDEX IF NOT EXISTS idx_availability_recurring ON availability_blocks(staff_id, day_of_week) WHERE is_recurring = true;

-- Full-text search indexes
CREATE INDEX IF NOT EXISTS idx_services_search ON services USING gin(to_tsvector('german', name || ' ' || COALESCE(description, '')));
CREATE INDEX IF NOT EXISTS idx_staff_search ON staff USING gin(to_tsvector('german', COALESCE(title, '') || ' ' || COALESCE(bio, '')));

-- =============================================================================
-- TRIGGERS
-- =============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply update triggers
CREATE TRIGGER set_timestamp
    BEFORE UPDATE ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp
    BEFORE UPDATE ON services
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp
    BEFORE UPDATE ON staff
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp
    BEFORE UPDATE ON appointments
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp
    BEFORE UPDATE ON cms_blocks
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

-- Function to update customer statistics
CREATE OR REPLACE FUNCTION update_customer_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'COMPLETED' AND OLD.status != 'COMPLETED' THEN
        UPDATE customers SET
            visit_count = visit_count + 1,
            total_spent = total_spent + NEW.total_amount,
            last_visit_date = NEW.start_time::date
        WHERE id = NEW.customer_id;
    ELSIF OLD.status = 'COMPLETED' AND NEW.status != 'COMPLETED' THEN
        -- Revert statistics if appointment is changed from completed
        UPDATE customers SET
            visit_count = GREATEST(0, visit_count - 1),
            total_spent = GREATEST(0, total_spent - OLD.total_amount)
        WHERE id = OLD.customer_id;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_customer_stats_trigger
    AFTER UPDATE OF status ON appointments
    FOR EACH ROW
    EXECUTE FUNCTION update_customer_stats();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_off ENABLE ROW LEVEL SECURITY;
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

-- Helper function to get user role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role AS $$
BEGIN
    RETURN COALESCE(
        (SELECT role FROM profiles WHERE id = auth.uid()),
        'CUSTOMER'::user_role
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Profiles policies
CREATE POLICY "Users can view own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id AND role = (SELECT role FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Admin full access to profiles"
    ON profiles FOR ALL
    USING (get_user_role() = 'ADMIN');

-- Public read access for basic info
CREATE POLICY "Public read locations"
    ON locations FOR SELECT
    USING (is_active = true);

CREATE POLICY "Public read service categories"
    ON service_categories FOR SELECT
    USING (is_active = true);

CREATE POLICY "Public read services"
    ON services FOR SELECT
    USING (is_active = true);

CREATE POLICY "Public read active staff"
    ON staff FOR SELECT
    USING (is_bookable_online = true);

-- Admin access
CREATE POLICY "Admin full access"
    ON locations FOR ALL
    USING (get_user_role() = 'ADMIN');

CREATE POLICY "Admin full access"
    ON service_categories FOR ALL
    USING (get_user_role() = 'ADMIN');

CREATE POLICY "Admin full access"
    ON services FOR ALL
    USING (get_user_role() = 'ADMIN');

CREATE POLICY "Admin full access"
    ON staff FOR ALL
    USING (get_user_role() = 'ADMIN');

CREATE POLICY "Admin full access"
    ON resources FOR ALL
    USING (get_user_role() = 'ADMIN');

-- Staff access (own data and location)
CREATE POLICY "Staff can view own data"
    ON staff FOR SELECT
    USING (profile_id = auth.uid() OR get_user_role() = 'ADMIN');

CREATE POLICY "Staff can update own data"
    ON staff FOR UPDATE
    USING (profile_id = auth.uid())
    WITH CHECK (profile_id = auth.uid());

-- Customer policies
CREATE POLICY "Customers can view own data"
    ON customers FOR SELECT
    USING (profile_id = auth.uid() OR get_user_role() IN ('ADMIN', 'STAFF'));

CREATE POLICY "Customers can update own data"
    ON customers FOR UPDATE
    USING (profile_id = auth.uid())
    WITH CHECK (profile_id = auth.uid());

-- Appointment policies
CREATE POLICY "Users can view own appointments"
    ON appointments FOR SELECT
    USING (
        customer_id IN (SELECT id FROM customers WHERE profile_id = auth.uid()) OR
        staff_id IN (SELECT id FROM staff WHERE profile_id = auth.uid()) OR
        get_user_role() = 'ADMIN'
    );

CREATE POLICY "Customers can create appointments"
    ON appointments FOR INSERT
    WITH CHECK (customer_id IN (SELECT id FROM customers WHERE profile_id = auth.uid()));

CREATE POLICY "Staff can update appointments"
    ON appointments FOR UPDATE
    USING (
        staff_id IN (SELECT id FROM staff WHERE profile_id = auth.uid()) OR
        get_user_role() = 'ADMIN'
    );

-- Payment transaction policies (read-only for customers)
CREATE POLICY "Users can view own payment transactions"
    ON payment_transactions FOR SELECT
    USING (
        appointment_id IN (
            SELECT id FROM appointments
            WHERE customer_id IN (SELECT id FROM customers WHERE profile_id = auth.uid())
        ) OR
        get_user_role() IN ('ADMIN', 'STAFF')
    );

-- Webhook events (admin only)
CREATE POLICY "Admin only webhook access"
    ON webhook_events FOR ALL
    USING (get_user_role() = 'ADMIN');

-- CMS blocks (public read, admin write)
CREATE POLICY "Public read published cms blocks"
    ON cms_blocks FOR SELECT
    USING (status = 'published');

CREATE POLICY "Admin full cms access"
    ON cms_blocks FOR ALL
    USING (get_user_role() = 'ADMIN');

-- Analytics (admin only)
CREATE POLICY "Admin only analytics access"
    ON analytics_events FOR ALL
    USING (get_user_role() = 'ADMIN');

-- Availability blocks (public read for bookable staff, staff can edit own)
CREATE POLICY "Public read staff availability"
    ON availability_blocks FOR SELECT
    USING (
        staff_id IN (SELECT id FROM staff WHERE is_bookable_online = true) OR
        get_user_role() IN ('ADMIN', 'STAFF')
    );

CREATE POLICY "Staff can manage own availability"
    ON availability_blocks FOR ALL
    USING (
        staff_id IN (SELECT id FROM staff WHERE profile_id = auth.uid()) OR
        get_user_role() = 'ADMIN'
    );

-- =============================================================================
-- FINAL SETUP
-- =============================================================================

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Create composite indexes for complex queries
CREATE INDEX IF NOT EXISTS idx_appointments_complex_search
    ON appointments(location_id, staff_id, start_time, status)
    WHERE status IN ('PENDING', 'CONFIRMED');

CREATE INDEX IF NOT EXISTS idx_availability_complex_search
    ON availability_blocks(staff_id, day_of_week, start_time, end_time)
    WHERE is_recurring = true;