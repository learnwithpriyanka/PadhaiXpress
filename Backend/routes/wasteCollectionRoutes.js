const express = require('express');
const WasteCollection = require('../models/wasteCollectionModel');
const authenticate = require('../middlewares/authenticate');
const requireAdmin = require('../middlewares/requireAdmin');

const router = express.Router();

// Health check — public by design (load balancers / uptime monitors).
router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'waste-collection' });
});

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
    const { value, error } = validateWasteCollection(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const doc = await WasteCollection.create({
      userId: req.user.id,
      ...value,
    });

    res.status(201).json(doc);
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
    const { page, limit, skip } = parsePagination(req);
    const [items, total] = await Promise.all([
      WasteCollection.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      WasteCollection.countDocuments(),
    ]);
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
    const { page, limit, skip } = parsePagination(req);
    const filter = { userId: req.user.id };
    const [items, total] = await Promise.all([
      WasteCollection.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      WasteCollection.countDocuments(filter),
    ]);
    res.json({ items, page, limit, total, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('Failed to fetch waste collections:', err);
    res.status(500).json({ error: 'Failed to fetch waste collection requests' });
  }
});

module.exports = router;
