// Rate limiters (extracted from server.js so tests can mount the
// exact production limiters).
//
// History: a single 100/15min bucket for every /api/ route blocked
// the admin dashboard after a night of testing. Reads/writes were
// then split (1000/300) and payment verify got 60/15min per IP —
// but on 2027-01-02 a real paid order still hit
// (Code: rate_limit:429): confirmation polling retries verify up
// to 15 times per payment, plus "Confirm my order" taps and
// auto-confirm on reload, across several payments from one IP
// (and behind the Hostinger proxy many students can share an
// egress IP). 60/IP is simply too small for confirmation traffic.
//
// Payment verify is therefore EXEMPT from the general write
// limiter and keyed per payment_id instead of per IP, with a
// generous ceiling. That is safe: verify requires auth and checks
// the Razorpay HMAC signature before any DB/Razorpay work, and it
// is idempotent — replaying it can only confirm the same paid
// order, never create a charge or a duplicate order. Create-order
// and COD stay strict (10/15min/IP): those start new payments.
const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = require("express-rate-limit");

const WINDOW_MS = 15 * 60 * 1000;

const apiReadLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 1000, // reads per IP per window — admin pages must never block
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});

const apiWriteLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 300, // writes per IP per window
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});

const contactLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 5, // 5 contact messages per IP per window
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many messages. Please try again later, or email support@padhaixpress.in." },
});

const paymentLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 10, // 10 payment attempts per IP per window (create-order, cod-order)
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many payment attempts. Please try again later." },
});

// Key verify by the Razorpay payment being confirmed, so one
// student's polling can never exhaust another student's bucket
// (shared campus/proxy IP included). Requests without a plausible
// payment_id fall back to the client IP bucket.
function paymentVerifyKey(req) {
  const paymentId = req.body?.razorpay_payment_id;
  if (typeof paymentId === "string" && /^pay_[A-Za-z0-9]{6,40}$/.test(paymentId)) {
    return `verify:${paymentId}`;
  }
  return `verify-ip:${ipKeyGenerator(req.ip)}`;
}

const paymentVerifyLimiter = rateLimit({
  windowMs: WINDOW_MS,
  // 300 confirmations per payment per window: polling (15) +
  // manual Confirm taps + reload auto-confirm, with huge headroom.
  // A legitimate paid order must never be told "try again later".
  limit: 300,
  keyGenerator: paymentVerifyKey,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many payment attempts. Please try again later." },
});

// Paths whose confirmation traffic must not consume (or be blocked
// by) the general write bucket. Lab Workbook verify and Print
// Your Project verify share the same polling pattern.
const PAYMENT_VERIFY_PATHS = [
  /^\/api\/payment\/verify\/?$/,
  /^\/api\/print\/orders\/[^/]+\/verify\/?$/,
];

function isPaymentVerifyPath(pathname) {
  return PAYMENT_VERIFY_PATHS.some((re) => re.test(pathname || ""));
}

// General /api/ limiter dispatch: reads and writes in separate
// buckets, payment-confirmation POSTs exempt (they have their own
// per-payment limiter mounted on the exact routes in server.js).
function apiLimiter(req, res, next) {
  const pathname = String(req.originalUrl || req.url || "").split("?")[0];
  if (req.method === "POST" && isPaymentVerifyPath(pathname)) return next();
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return apiReadLimiter(req, res, next);
  }
  return apiWriteLimiter(req, res, next);
}

module.exports = {
  apiReadLimiter,
  apiWriteLimiter,
  contactLimiter,
  paymentLimiter,
  paymentVerifyLimiter,
  paymentVerifyKey,
  isPaymentVerifyPath,
  apiLimiter,
};
