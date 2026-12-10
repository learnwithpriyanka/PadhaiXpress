const express = require('express');
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');
const authenticate = require('../middlewares/authenticate');
const requireAdmin = require('../middlewares/requireAdmin');

const router = express.Router();

// Health check — public by design (load balancers / uptime monitors).
router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'waste-collection' });
});

// The handlers below need the service-role client. When Supabase is
// not configured they answer 503 instead of crashing.
function requireSupabase(res) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    res.status(503).json({ error: 'Authentication is not configured' });
    return null;
  }
  return supabase;
}

// The `waste_collection` table stores snake_case columns; the
// validated request value (camelCase) is mapped on write, and rows
// are returned as stored. `pickup_address` is a jsonb object and
// `preferred_pickup_date` a timestamptz.
function toWasteRow(userId, value) {
  return {
    user_id: userId,
    estimated_weight: value.estimatedWeight,
    weight_unit: value.weightUnit ?? null,
    pickup_address: value.pickupAddress,
    contact_phone: value.contactPhone,
    preferred_pickup_date: value.preferredPickupDate.toISOString(),
    preferred_pickup_time: value.preferredPickupTime ?? null,
    waste_type: value.wasteType ?? null,
    estimated_value: value.estimatedValue ?? null,
    status: 'pending',
  };
}

async function fetchWastePage(supabase, userId, page, limit, skip) {
  // userId null means the admin view (every request); otherwise the
  // count is scoped to the caller too, so totalPages is honest.
  let listQuery = supabase.from('waste_collection').select('*');
  let countQuery = supabase
    .from('waste_collection')
    .select('*', { count: 'exact', head: true });
  if (userId) {
    listQuery = listQuery.eq('user_id', userId);
    countQuery = countQuery.eq('user_id', userId);
  }
  const { data: items, error } = await listQuery
    .order('created_at', { ascending: false })
    .range(skip, skip + limit - 1);
  if (error) throw error;
  const { count, error: countError } = await countQuery;
  if (countError) throw countError;
  return { items: items || [], total: count ?? 0 };
}

// --- shared helpers ---

function parsePagination(req) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  // Limit defaults to 20 and is capped at 50.
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidPhone(value) {
  if (typeof value !== 'string') return false;
  // Allow common separators, then require 10-15 digits.
  const digits = value.replace(/[\s\-()+]/g, '');
  return /^\d{10,15}$/.test(digits);
}

const WEIGHT_UNITS = ['kg', 'lbs'];
const PICKUP_TIMES = ['morning', 'afternoon', 'evening'];
const WASTE_TYPES = ['newspaper', 'magazine', 'cardboard', 'mixed', 'other'];

// Validates a waste-collection request body. Returns { value } on
// success or { error } with a 400 message. The caller id is never
// taken from the body — it comes from req.user.id.
function validateWasteCollection(body) {
  const {
    estimatedWeight,
    weightUnit,
    pickupAddress,
    contactPhone,
    preferredPickupDate,
    preferredPickupTime,
    wasteType,
    estimatedValue,
  } = body || {};

  if (typeof estimatedWeight !== 'number' || !Number.isFinite(estimatedWeight) || estimatedWeight <= 0) {
    return { error: 'estimatedWeight must be a number greater than 0' };
  }
  if (weightUnit !== undefined && !WEIGHT_UNITS.includes(weightUnit)) {
    return { error: 'weightUnit must be kg or lbs' };
  }
  if (!pickupAddress || typeof pickupAddress !== 'object' || Array.isArray(pickupAddress)) {
    return { error: 'pickupAddress is required' };
  }
  for (const field of ['street', 'city', 'state', 'zipCode']) {
    if (!isNonEmptyString(pickupAddress[field])) {
      return { error: `pickupAddress.${field} is required` };
    }
  }
  if (pickupAddress.country !== undefined && !isNonEmptyString(pickupAddress.country)) {
    return { error: 'pickupAddress.country must be a non-empty string' };
  }
  if (!isValidPhone(contactPhone)) {
    return { error: 'contactPhone must be 10-15 digits' };
  }
  const pickupDate = new Date(preferredPickupDate);
  if (!preferredPickupDate || Number.isNaN(pickupDate.getTime())) {
    return { error: 'preferredPickupDate must be a valid date' };
  }
  if (preferredPickupTime !== undefined && !PICKUP_TIMES.includes(preferredPickupTime)) {
    return { error: 'preferredPickupTime must be morning, afternoon or evening' };
  }
  if (wasteType !== undefined && !WASTE_TYPES.includes(wasteType)) {
    return { error: 'wasteType is not recognised' };
  }
  if (estimatedValue !== undefined && (typeof estimatedValue !== 'number' || !Number.isFinite(estimatedValue) || estimatedValue < 0)) {
    return { error: 'estimatedValue must be a number of 0 or more' };
  }

  return {
    value: {
      estimatedWeight,
      weightUnit,
      pickupAddress: {
        street: pickupAddress.street.trim(),
        city: pickupAddress.city.trim(),
        state: pickupAddress.state.trim(),
        zipCode: pickupAddress.zipCode.trim(),
        country: pickupAddress.country ? pickupAddress.country.trim() : undefined,
        coordinates: pickupAddress.coordinates,
      },
      contactPhone: contactPhone.replace(/[\s\-()+]/g, ''),
      preferredPickupDate: pickupDate,
      preferredPickupTime,
      wasteType,
      estimatedValue,
    },
  };
}

// Create a new waste collection request — the caller's own request.
// The user id always comes from the authenticated token, never the body.
router.post('/', authenticate, async (req, res) => {
  try {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const { value, error } = validateWasteCollection(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const { data: row, error: insertError } = await supabase
      .from('waste_collection')
      .insert(toWasteRow(req.user.id, value))
      .select()
      .single();
    if (insertError) throw insertError;

    res.status(201).json(row);
  } catch (err) {
    console.error('Failed to create waste collection:', err);
    res.status(500).json({ error: 'Failed to create waste collection request' });
  }
});

// Admin-only: every request, paginated. Must be defined before the
// caller-scoped GET '/' below (there is no /:id route, but the order
// keeps the admin path unambiguous).
router.get('/all', authenticate, requireAdmin, async (req, res) => {
  try {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const { page, limit, skip } = parsePagination(req);
    const { items, total } = await fetchWastePage(supabase, null, page, limit, skip);
    res.json({ items, page, limit, total, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('Failed to fetch waste collections:', err);
    res.status(500).json({ error: 'Failed to fetch waste collection requests' });
  }
});

// The caller's own requests only, paginated. Never returns other
// customers' names, phones or addresses.
router.get('/', authenticate, async (req, res) => {
  try {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const { page, limit, skip } = parsePagination(req);
    const { items, total } = await fetchWastePage(supabase, req.user.id, page, limit, skip);
    res.json({ items, page, limit, total, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('Failed to fetch waste collections:', err);
    res.status(500).json({ error: 'Failed to fetch waste collection requests' });
  }
});

module.exports = router;
