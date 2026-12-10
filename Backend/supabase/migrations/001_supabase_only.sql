-- PadhaiXpress — Supabase-only migration (001_supabase_only.sql)
--
-- WHAT THIS CREATES
--   * `payments` — the server-side record of every Razorpay payment.
--     The backend writes it when it creates a Razorpay order and marks
--     it paid only after the HMAC signature checks out AND a live
--     Razorpay fetch confirms the payment is captured. This table is
--     the source of truth for whether money actually arrived.
--   * `waste_collection` — customer waste-collection pickup requests.
--
-- HOW TO RUN IT
--   Run this file in the Supabase dashboard: SQL Editor -> New query
--   -> paste -> Run. Do this BEFORE starting the backend, or the
--   payment and waste-collection endpoints will answer 502 (the
--   tables do not exist yet).
--
-- SECURITY
--   Row Level Security is enabled on both tables and NO permissive
--   policies are added. The backend uses the service-role key, which
--   bypasses RLS, so it can read/write everything. The frontend uses
--   the anon key, which is bound by RLS — with no policies, the
--   browser cannot read or write these tables directly. That is
--   deliberate: payments and pickup requests go through the backend
--   only, where the server checks ownership on every request.
--
-- EXISTING MONGODB DATA IS NOT MIGRATED BY THIS FILE
--   Old MongoDB orders, profiles, payment records and waste requests
--   stay in MongoDB until you decide what to do with them. This file
--   only creates the new tables; it deletes nothing and moves no
--   rows. If you need the old data, export it from MongoDB and import
--   it into these tables separately.
--
-- BACKEND REQUIREMENTS
--   The backend now needs only SUPABASE_URL and
--   SUPABASE_SERVICE_ROLE_KEY (plus the Razorpay keys) in its .env.
--   There is no MONGO_URL any more.

-- ---------------------------------------------------------------------------
-- payments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Set when the Razorpay order is created. Unique so a Razorpay
  -- order id can never be attached to two payment records.
  razorpay_order_id text NOT NULL UNIQUE,
  -- Set only once the payment is verified paid. Unique so a payment
  -- id can never be attached to two records.
  razorpay_payment_id text UNIQUE,
  -- Supabase Auth UUID of the customer who is paying.
  user_id uuid NOT NULL,
  -- The items that were paid for, as priced server-side:
  -- [{ "productId": "...", "quantity": 1, "unitPrice": 330 }]
  -- (unitPrice is in rupees; the authoritative amount is `amount`.)
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Amount actually charged, in paise. Computed server-side from
  -- product prices; never taken from the client.
  amount integer NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'INR',
  coupon_code text,
  -- The Supabase `orders` row this payment retries, if any.
  -- Null for a fresh checkout.
  supabase_order_id uuid,
  status text NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'paid', 'failed')),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payments_user_id_idx ON public.payments (user_id);
CREATE INDEX IF NOT EXISTS payments_razorpay_order_id_idx
  ON public.payments (razorpay_order_id);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
-- No policies: service-role only. Do NOT add a public read/write
-- policy — payment records must never be readable from the browser.

-- ---------------------------------------------------------------------------
-- waste_collection
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.waste_collection (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Supabase Auth UUID of the customer who requested the pickup.
  user_id uuid NOT NULL,
  estimated_weight numeric NOT NULL CHECK (estimated_weight > 0),
  -- 'kg' or 'lbs'.
  weight_unit text,
  -- { "street": "...", "city": "...", "state": "...",
  --   "zipCode": "...", "country": "...", "coordinates": ... }
  pickup_address jsonb NOT NULL,
  contact_phone text NOT NULL,
  preferred_pickup_date timestamptz NOT NULL,
  -- 'morning', 'afternoon' or 'evening'.
  preferred_pickup_time text,
  -- 'newspaper', 'magazine', 'cardboard', 'mixed' or 'other'.
  waste_type text,
  estimated_value numeric CHECK (estimated_value >= 0),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS waste_collection_user_id_idx
  ON public.waste_collection (user_id);

ALTER TABLE public.waste_collection ENABLE ROW LEVEL SECURITY;
-- No policies: service-role only. Pickup requests contain names,
-- phone numbers and home addresses and must never be publicly
-- readable; the backend checks ownership on every request.
