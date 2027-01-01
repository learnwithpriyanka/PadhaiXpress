// Rate limiting REMOVED 2027-01-02 on the owner's instruction:
// "Ab rate limit wala hata do yaar, jo extra layer hum log lagaye
// the na use hata do is system ke liye" / "payment pehle jaisa
// karo (online payment -> direct success), baaki sab same rahe".
//
// History: a 100/15min/IP bucket blocked the admin dashboard, then
// a 60/15min/IP verify bucket blocked a real paid order's
// confirmation (Code: rate_limit:429). The owner asked for the
// extra layer to be removed entirely rather than tuned again.
//
// server.js no longer mounts any limiter. This module remains only
// as pass-through no-ops so any stale import cannot crash the
// server; nothing in production uses it. Protection that remains:
// authentication, Razorpay signature + server-side API fetch
// checks, server-side pricing, helmet/CORS. There is deliberately
// NO request-count abuse limiter now — that is the owner's call.
function passThrough(req, res, next) { return next(); }

module.exports = {
  apiReadLimiter: passThrough,
  apiWriteLimiter: passThrough,
  contactLimiter: passThrough,
  paymentLimiter: passThrough,
  paymentVerifyLimiter: passThrough,
  paymentVerifyKey: () => 'removed',
  isPaymentVerifyPath: () => false,
  apiLimiter: passThrough,
};
