// Auth is Supabase-only. There is no local signup/login here: the
// old self-issued JWT cookie system was removed because it conflicted
// with Supabase Auth, the cookie was never verified by anything, and
// the frontend never called these endpoints (it signs in with
// supabase.auth directly). Users are created in Supabase; the Mongo
// rows below are keyed to the Supabase user by their UUID string
// (req.user.id), never by a Mongo ObjectId.
const mongoose = require('mongoose');
const UserData = require('../models/usermodel');
const OrderData = require('../models/orderModel');
const Payment = require('../models/paymentModel');
const Profile = require('../models/Profile');
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');

// Address fields allowed from a request body. The Profile address
// schema only defines these four — anything else in req.body is
// dropped, never assigned or pushed (no mass assignment).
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
    const supabaseUser = req.user || null;
    const profile = supabaseUser
      ? await Profile.findOne({ user: supabaseUser.id })
      : null;

    // 404 only when there is no profile row AND no Supabase user. A
    // missing profile row alone is normal (the user never saved one)
    // and returns the Supabase user with a null profile, not an error.
    if (!profile && !supabaseUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      user: supabaseUser
        ? {
            id: supabaseUser.id,
            email: supabaseUser.email,
            name: supabaseDisplayName(supabaseUser),
          }
        : null,
      profile: profile || null,
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports.getUserAddress = async (req, res) => {
  try {
    // Looked up by Supabase UUID string, not by Mongo _id (which is
    // an ObjectId and can never equal a UUID).
    const user = await UserData.findOne({ supabaseId: req.user.id });

    // No Mongo row is normal for a Supabase-only user — not an error.
    res.json({ address: user ? user.address : null });
  } catch (error) {
    console.error('Error fetching user address:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports.getOrderHistory = async (req, res) => {
  try {
    const userId = req.user.id; // Supabase UUID string
    const orders = await OrderData.find({ userId }).sort({ date: -1 });

    // An empty order list is a successful empty result, not a 404.
    res.json({ orders: orders || [] });
  } catch (error) {
    console.error('Error fetching order history:', error);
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

    // A backend order is only saved for a payment the server has
    // verified. The Razorpay fields the client sends are claims, not
    // proof: the Payment record (written by /api/payment/verify or
    // the webhook after a signature check AND a live Razorpay fetch)
    // is the source of truth. COD orders never reach this endpoint —
    // the frontend writes those straight to Supabase.
    if (
      typeof razorpay_order_id !== 'string' || !razorpay_order_id.trim() ||
      typeof razorpay_payment_id !== 'string' || !razorpay_payment_id.trim()
    ) {
      return res.status(402).json({ error: 'Payment not verified' });
    }
    const payment = await Payment.findOne({ razorpay_order_id: razorpay_order_id.trim() });
    if (
      !payment ||
      payment.status !== 'paid' ||
      payment.razorpay_payment_id !== razorpay_payment_id ||
      payment.userId !== userId
    ) {
      return res.status(402).json({ error: 'Payment not verified' });
    }
    // The items being ordered must be the items that were paid for —
    // otherwise a cheap payment could be reused to order expensive
    // items. Only id + quantity are compared (names and per-item
    // prices are display data; the total below is authoritative).
    // payment.items defaults to [] in the schema, but a legacy record
    // may lack it — treat a missing list as "does not match", not a crash.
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

    const newOrder = new OrderData({
      userId,
      address: address.trim(),
      products,
      // The server-computed amount from the verified payment record
      // (paise -> rupees). A client-sent total is validated for shape
      // above but never trusted as the amount charged.
      total: payment.amount / 100,
      date: new Date(),
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    });

    await newOrder.save();

    res.status(201).json({ message: 'Order placed successfully' });
  } catch (error) {
    console.error('Error placing order:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports.UserProfile = async (req, res) => {
  try {
    let profile = await Profile.findOne({ user: req.user.id });
    if (!profile) {
      profile = new Profile({
        user: req.user.id,
        name: supabaseDisplayName(req.user),
        email: req.user.email,
        addresses: [],
      });
      await profile.save();
    }
    res.json(profile);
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

    let profile = await Profile.findOne({ user: req.user.id });
    if (!profile) {
      profile = new Profile({
        user: req.user.id,
        name: supabaseDisplayName(req.user),
        email: req.user.email,
        addresses: [],
      });
    }
    profile.addresses.push(value);
    await profile.save();
    res.status(201).json(profile.addresses[profile.addresses.length - 1]);
  } catch (error) {
    console.error('Error adding address:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports.UpdateAddress = async (req, res) => {
  try {
    // A malformed id is a client error (400), not a lookup miss — and
    // it must not reach the subdocument lookup, which can throw on an
    // uncastable id.
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Address id is not valid.' });
    }
    const profile = await Profile.findOne({ user: req.user.id });
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    const address = profile.addresses.id(req.params.id);
    if (!address) return res.status(404).json({ error: 'Address not found' });

    const { value, error } = pickAddressFields(req.body || {});
    if (error) {
      return res.status(400).json({ error });
    }
    if (Object.keys(value).length === 0) {
      return res.status(400).json({ error: 'No address fields to update.' });
    }

    // Only the whitelisted fields above are applied — never the raw body.
    Object.assign(address, value);
    await profile.save();
    res.json(address);
  } catch (error) {
    console.error('Error updating address:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports.DeleteAddress = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Address id is not valid.' });
    }
    const profile = await Profile.findOne({ user: req.user.id });
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    const address = profile.addresses.id(req.params.id);
    if (!address) return res.status(404).json({ error: 'Address not found' });

    profile.addresses.pull(req.params.id);
    await profile.save();
    res.json({ message: 'Address deleted' });
  } catch (error) {
    console.error('Error deleting address:', error);
    res.status(500).json({ error: 'Server error' });
  }
};
