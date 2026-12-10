const mongoose = require('mongoose');
// User Schema
const userDataSchema = new mongoose.Schema({
  // Supabase Auth UUID (string). The Mongo user row is keyed to the
  // Supabase user by this field — never by the Mongo _id, which is an
  // ObjectId and can never equal a Supabase UUID. Sparse so existing
  // rows without one do not break the unique index.
  supabaseId: { type: String, unique: true, sparse: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  universityId: { type: String, required: true },
  address: { type: String, default: null },
  // isVerified: { type: Boolean, default: false },
  // verificationCode: String,
});



const UserData = mongoose.model("UserData", userDataSchema);
 
module.exports = UserData;

