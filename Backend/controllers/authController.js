// Auth is Supabase-only, and so is all data now. There is no local
// signup/login here (the old self-issued JWT cookie system was
// removed), and there is no MongoDB any more: profiles, addresses,
// orders and payment records all live in Supabase tables, keyed to
// the Supabase user by their UUID string (req.user.id).
//
// Tables used here (see Backend/supabase/migrations/001_supabase_only.sql):
//   users    — id (Supabase UUID), email, name, address (single
//              address object or null), role
//   orders   — user_id, address, total, status, payment_method,
//              razorpay_payment_id, razorpay_order_id,
//              razorpay_signature
//   order_items — order_id, product_id, quantity, price, page_type
//   payments — razorpay_order_id, razorpay_payment_id, user_id,
//              items (jsonb), amount (paise), status
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');

// Address fields allowed from a request body. The `users.address`
// value only ever holds these four — anything else in req.body is
// dropped, never assigned (no mass assignment).
const ADDRESS_FIELDS = ['street', 'city', 'state', 'pincode'];

function pickAddressFields(body) {
  const picked = {};
  for (const field of ADDRESS_FIELDS) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      return { error: `${field} must be a non-empty string` };
    }
    picked[field] = body[field].trim();
  }
  return { value: picked };
}

function supabaseDisplayName(user) {
  return (
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    null
  );
}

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

async function findUserRow(supabase, userId) {
  const { data: row, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return row;
}

// Find the caller's `users` row, creating a minimal one when the
// Supabase Auth user has no row yet (e.g. signed up before the row
// was ever written). Used by the profile/address handlers.
async function findOrCreateUserRow(supabase, user) {
  const existing = await findUserRow(supabase, user.id);
  if (existing) return existing;
  const insert = { id: user.id };
  if (user.email) insert.email = user.email;
  const name = supabaseDisplayName(user);
  if (name) insert.name = name;
  const { data: row, error } = await supabase
    .from('users')
    .insert(insert)
    .select()
    .single();
  if (error) throw error;
  return row;
}

module.exports.logoutUser = async (req, res) => {
  // Drop any legacy local-JWT cookie left over from the old auth system.
  res.clearCookie('token');

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(200).json({
      message:
        'Signed out locally. Server-side sign-out is not configured — call supabase.auth.signOut() in the client to end the Supabase session.',
    });
  }

  const token = req.accessToken;
  if (!token) {
    return res.status(200).json({
      message:
        'No session token was sent. Call supabase.auth.signOut() in the client to clear the local session.',
    });
  }

  // signOut can throw (e.g. network failure to Supabase); a throw here
  // must not become an unhandled rejection — the client still has to
  // clear its own session either way.
  let signOutError = null;
  try {
    ({ error: signOutError } = await supabase.auth.admin.signOut(token));
  } catch (err) {
    signOutError = err;
  }
  if (signOutError) {
    // The token may already be expired or revoked; the client must
    // still clear its own session.
    return res.status(200).json({
      message:
        'Server-side sign-out did not complete (the session may already have ended). Call supabase.auth.signOut() in the client to clear the local session.',
    });
  }

  return res.status(200).json({ message: 'Signed out successfully.' });
};

module.exports.getUserProfile = async (req, res) => {
  try {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const row = await findUserRow(supabase, req.user.id);
    if (!row) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      user: {
        id: row.id,
        email: row.email,
        name: row.name || supabaseDisplayName(req.user),
      },
      profile: row,
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports.getUserAddress = async (req, res) => {
  try {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const row = await findUserRow(supabase, req.user.id);

    // No `users` row is normal for a Supabase-only user — not an
    // error. The address is a single object (or null) on the row.
    res.json({ address: row ? row.address ?? null : null });
  } catch (error) {
    console.error('Error fetching user address:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports.getOrderHistory = async (req, res) => {
  try {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const { data: orders, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;

    // An empty order list is a successful empty result, not a 404.
    res.json({ orders: orders || [] });
  } catch (error) {
    console.error('Error fetching order history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Order cancellation rule (Navnit, 2027-01-01): a customer may cancel
// only while the order is still in its initial "Placed" stage. Once
// printing has started (Printed or beyond) cancellation is refused
// server-side, whatever the frontend shows. Raw pre-print statuses:
// regular orders are created as 'placed' (COD) or 'paid' (online) and
// may sit at 'pending'/'confirmed'; custom print orders start at
// 'placed' and may be 'accepted_by_printer' before printing begins.
// 'printing' counts as the Printed stage — no longer cancellable.
const CANCELLABLE_STATUSES = {
  regular: ['placed', 'pending', 'paid', 'confirmed'],
  custom: ['placed', 'accepted_by_printer'],
};
const CANCEL_TABLES = { regular: 'orders', custom: 'custom_workbook_orders' };

module.exports.cancelOrder = async (req, res) => {
  try {
    const type = req.body?.type;
    if (!CANCEL_TABLES[type]) {
      return res.status(400).json({ error: 'Order type must be regular or custom.' });
    }
    const supabase = requireSupabase(res);
    if (!supabase) return;
    const table = CANCEL_TABLES[type];
    // Atomic guard: the status condition is part of the UPDATE, so an
    // order that moves to Printed between page load and this request
    // (or a double-click) cannot slip through.
    const { data: updated, error } = await supabase
      .from(table)
      .update({ status: 'cancelled' })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .in('status', CANCELLABLE_STATUSES[type])
      .select();
    if (error) throw error;
    if (updated && updated.length > 0) {
      return res.json({ message: 'Order cancelled.', order: updated[0] });
    }
    // Nothing updated: either not this user's order, or it has already
    // moved past Placed. Distinguish without leaking other users' orders.
    const { data: existing, error: fetchError } = await supabase
      .from(table)
      .select('id, status')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();
    if (fetchError) throw fetchError;
    if (!existing) return res.status(404).json({ error: 'Order not found.' });
    if (String(existing.status).toLowerCase() === 'cancelled') {
      return res.status(409).json({ error: 'This order is already cancelled.' });
    }
    return res.status(409).json({
      error: 'This order can no longer be cancelled because printing has started.',
    });
  } catch (error) {
    console.error('Error cancelling order:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports.placeOrder = async (req, res) => {
  try {
    const userId = req.user.id; // Supabase UUID string
    const { address, products, total, razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;

    // Shape validation (unchanged).
    if (typeof address !== 'string' || !address.trim()) {
      return res.status(400).json({ error: 'A delivery address is required.' });
    }
    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({ error: 'At least one product is required.' });
    }
    for (const product of products) {
      if (
        !product ||
        typeof product.id !== 'string' ||
        typeof product.name !== 'string' ||
        typeof product.quantity !== 'number' ||
        product.quantity <= 0 ||
        typeof product.price !== 'number' ||
        product.price < 0
      ) {
        return res.status(400).json({ error: 'Each product needs an id, name, quantity and price.' });
      }
    }
    if (typeof total !== 'number' || !Number.isFinite(total) || total < 0) {
      return res.status(400).json({ error: 'A valid order total is required.' });
    }

    const supabase = requireSupabase(res);
    if (!supabase) return;

    // A backend order is only saved for a payment the server has
    // verified. The Razorpay fields the client sends are claims, not
    // proof: the `payments` row (written by /api/payment/verify or
    // the webhook after a signature check AND a live Razorpay fetch)
    // is the source of truth. COD orders never reach this endpoint —
    // the frontend writes those straight to Supabase.
    if (
      typeof razorpay_order_id !== 'string' || !razorpay_order_id.trim() ||
      typeof razorpay_payment_id !== 'string' || !razorpay_payment_id.trim()
    ) {
      return res.status(402).json({ error: 'Payment not verified' });
    }
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .select('*')
      .eq('razorpay_order_id', razorpay_order_id.trim())
      .maybeSingle();
    if (paymentError) throw paymentError;
    if (
      !payment ||
      payment.status !== 'paid' ||
      payment.razorpay_payment_id !== razorpay_payment_id ||
      payment.user_id !== userId
    ) {
      return res.status(402).json({ error: 'Payment not verified' });
    }
    // The items being ordered must be the items that were paid for —
    // otherwise a cheap payment could be reused to order expensive
    // items. Only id + quantity are compared (names and per-item
    // prices are display data; the total below is authoritative).
    // A payment row without items is treated as "does not match",
    // not a crash.
    const paidItemList = payment.items || [];
    const paidItems = new Map(
      paidItemList.map((it) => [`${it.productId}|${it.quantity}`, true])
    );
    const itemsMatch =
      products.length === paidItemList.length &&
      products.every((p) => paidItems.has(`${p.id}|${p.quantity}`));
    if (!itemsMatch) {
      return res.status(402).json({ error: 'Order items do not match the verified payment.' });
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        user_id: userId,
        address: address.trim(),
        // The server-computed amount from the verified payment record
        // (paise -> rupees). A client-sent total is validated for
        // shape above but never trusted as the amount charged.
        total: payment.amount / 100,
        status: 'paid',
        payment_method: 'razorpay',
        razorpay_payment_id,
        razorpay_order_id,
        razorpay_signature: razorpay_signature || null,
      })
      .select()
      .single();
    if (orderError) throw orderError;

    // The paid payment record does not store a page type (its items
    // are { productId, quantity, unitPrice }), and neither does the
    // client payload here, so order_items.page_type is null.
    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(
        products.map((p) => ({
          order_id: order.id,
          product_id: p.id,
          quantity: p.quantity,
          price: p.price,
          page_type: null,
        }))
      );
    if (itemsError) {
      // Do not leave a bare order with no items behind.
      await supabase.from('orders').delete().eq('id', order.id);
      throw itemsError;
    }

    res.status(201).json({ message: 'Order placed successfully' });
  } catch (error) {
    console.error('Error placing order:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports.UserProfile = async (req, res) => {
  try {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const row = await findOrCreateUserRow(supabase, req.user);
    res.json(row);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports.AddAddress = async (req, res) => {
  try {
    const { value, error } = pickAddressFields(req.body || {});
    if (error) {
      return res.status(400).json({ error });
    }
    for (const field of ADDRESS_FIELDS) {
      if (value[field] === undefined) {
        return res.status(400).json({ error: `${field} is required.` });
      }
    }

    const supabase = requireSupabase(res);
    if (!supabase) return;

    // The frontend stores ONE address in `users.address`; adding
    // when one already exists replaces it.
    const row = await findOrCreateUserRow(supabase, req.user);
    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({ address: value })
      .eq('id', row.id)
      .select()
      .single();
    if (updateError) throw updateError;
    res.status(201).json(updated.address);
  } catch (error) {
    console.error('Error adding address:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports.UpdateAddress = async (req, res) => {
  try {
    // The `:id` in the route is accepted but ignored: the frontend
    // stores ONE address in `users.address`, so there is no address
    // id to look up. A malformed id is not an error here — the
    // address is found by the caller's user id, not by the param.
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const row = await findUserRow(supabase, req.user.id);
    if (!row) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    if (!row.address) {
      return res.status(404).json({ error: 'Address not found' });
    }

    const { value, error } = pickAddressFields(req.body || {});
    if (error) {
      return res.status(400).json({ error });
    }
    if (Object.keys(value).length === 0) {
      return res.status(400).json({ error: 'No address fields to update.' });
    }

    // Only the whitelisted fields above are applied — never the raw
    // body. Fields not sent keep their existing value.
    const merged = { ...row.address, ...value };
    const { data: updated, error: updateError } = await supabase
      .from('users')
      .update({ address: merged })
      .eq('id', row.id)
      .select()
      .single();
    if (updateError) throw updateError;
    res.json(updated.address);
  } catch (error) {
    console.error('Error updating address:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports.DeleteAddress = async (req, res) => {
  try {
    // The `:id` in the route is accepted but ignored (see
    // UpdateAddress): the address is the single `users.address`
    // value, found by the caller's user id.
    const supabase = requireSupabase(res);
    if (!supabase) return;

    const row = await findUserRow(supabase, req.user.id);
    if (!row) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    if (!row.address) {
      return res.status(404).json({ error: 'Address not found' });
    }

    const { error: updateError } = await supabase
      .from('users')
      .update({ address: null })
      .eq('id', row.id);
    if (updateError) throw updateError;
    res.json({ message: 'Address deleted' });
  } catch (error) {
    console.error('Error deleting address:', error);
    res.status(500).json({ error: 'Server error' });
  }
};
