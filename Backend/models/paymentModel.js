const mongoose = require('mongoose');

const paymentItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    // Unit price in rupees, as computed server-side at order time.
    // Informational: the authoritative charged amount is `amount`.
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    // Set once the Razorpay order exists. Sparse so the record can be
    // saved first (its _id becomes the Razorpay receipt) without
    // violating the unique index.
    razorpay_order_id: { type: String, unique: true, sparse: true },
    // Set only once the payment is verified paid. Sparse unique so a
    // payment id can never be attached to two records.
    razorpay_payment_id: { type: String, unique: true, sparse: true },
    // Supabase Auth UUID string — NOT a Mongo ObjectId.
    userId: { type: String, required: true },
    items: { type: [paymentItemSchema], default: [] },
    // Amount actually charged, in paise. Computed server-side from
    // product prices; never taken from the client.
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    couponCode: { type: String, default: null },
    // The Supabase `orders` row this payment retries, if any.
    // Null for a fresh checkout.
    supabaseOrderId: { type: String, default: null },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed'],
      default: 'created',
    },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
