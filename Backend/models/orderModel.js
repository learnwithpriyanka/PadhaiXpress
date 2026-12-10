const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  userId: {
    // Supabase Auth UUID (string). Storing it as an ObjectId threw a
    // CastError on every query, because req.user.id is a UUID string.
    type: String,
    required: true,
  },
  address: {
    type: String,
    required: true,
  },
  products: [
    {
      id: { type: String, required: true },
      name: { type: String, required: true },
      quantity: { type: Number, required: true },
      price: { type: Number, required: true },
    },
  ],
  total: {
    type: Number,
    required: true,
  },
  razorpay_payment_id: { type: String },
  razorpay_order_id: { type: String },
  razorpay_signature: { type: String },
  date: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Order', orderSchema);