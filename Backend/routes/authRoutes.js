const express = require('express');
const router = express.Router();
// Auth is Supabase-only: there is no local /signup or /signin route
// any more (the self-issued JWT system was removed). The frontend
// signs users in with supabase.auth directly.
const { logoutUser, getUserProfile, getUserAddress, getOrderHistory, placeOrder, cancelOrder } = require("../controllers/authController");
const authenticate = require('../middlewares/authenticate');

// Ends the Supabase session server-side (admin sign-out by token).
router.get("/logout", authenticate, logoutUser);
// The authenticated user's Supabase `users` row (if any).
router.get("/profile", authenticate, getUserProfile);
router.get('/user/address', authenticate, getUserAddress);
router.get('/orders', authenticate, getOrderHistory);
router.post('/orders', authenticate, placeOrder);
// Cancel own order — server enforces Placed-only (see authController).
router.post('/orders/:id/cancel', authenticate, cancelOrder);

// NOTE: the address/profile handlers (UserProfile, AddAddress,
// UpdateAddress, DeleteAddress) live ONLY under /api/profile
// (routes/profile.js). They used to be mounted here too, which ran
// the same handlers at two different paths — that duplication is gone.

module.exports = router;
