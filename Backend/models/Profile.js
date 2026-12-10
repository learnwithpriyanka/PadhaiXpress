const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema({
    street: String,
    city: String,
    state: String,
    pincode: String
});

const profileSchema = new mongoose.Schema({
    // Supabase Auth UUID (string), not a Mongo ObjectId: the profile
    // belongs to the Supabase user, and req.user.id is a UUID string.
    user: {
        type: String,
        required: true,
        unique: true
    },
    name: String,
    email: String,
    phone: String,
    addresses: [addressSchema]
});

module.exports = mongoose.model('Profile', profileSchema);