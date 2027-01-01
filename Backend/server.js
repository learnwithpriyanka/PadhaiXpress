require("dotenv").config();
const fs = require("fs");
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");
const cors = require("cors");

// Import routes
const authRouter = require("./routes/authRoutes");
const profileRoutes = require("./routes/profile"); // Updated path
const paymentRoutes = require("./routes/paymentRoutes");
const wasteCollectionRoutes = require("./routes/wasteCollectionRoutes");

const app = express();

// The app runs behind a proxy on Render, so the client IP comes from
// X-Forwarded-For. Trusting one proxy hop makes req.ip (and therefore
// the rate limiters below) see the real client IP instead of the
// proxy's. Without this, every client would share one rate-limit
// bucket. Only one hop is trusted — never trust an unbounded chain.
app.set("trust proxy", 1);

// Security headers (CSP, HSTS, X-Content-Type-Options, etc.).
// The CSP is tuned for the frontend this same app serves (see the
// static block near the bottom): the page loads Bootstrap and Font
// Awesome from CDNs, Inter from Google Fonts, talks to Supabase
// directly from the browser, and opens Razorpay Checkout. Helmet's
// default CSP (script-src/connect-src 'self' only) would block all
// of those and break the site and checkout, so each external origin
// the frontend actually uses is listed explicitly — nothing wider.
app.use(helmet({
  // Helmet defaults to Referrer-Policy: no-referrer, which makes
  // OpenStreetMap tile servers return 403 "Access blocked" (their
  // tile policy requires a valid referer). strict-origin-when-cross-origin
  // sends only the origin, which satisfies OSM without leaking paths.
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "https://cdn.jsdelivr.net",
        "https://checkout.razorpay.com",
      ],
      styleSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://cdn.jsdelivr.net",
        "https://cdnjs.cloudflare.com",
        "https://fonts.googleapis.com",
      ],
      fontSrc: [
        "'self'",
        "data:",
        "https://cdnjs.cloudflare.com",
        "https://fonts.gstatic.com",
      ],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: [
        "'self'",
        "https://cdn.jsdelivr.net",
        "https://*.supabase.co",
        "wss://*.supabase.co",
        "https://checkout.razorpay.com",
        "https://api.razorpay.com",
        "https://lumberjack.razorpay.com",
      ],
      frameSrc: [
        "https://checkout.razorpay.com",
        "https://api.razorpay.com",
      ],
      workerSrc: ["'self'", "blob:"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
    },
  },
}));

// Rate limiting. Reads and writes are limited separately: a single
// 100/15min bucket for every /api/ route (the old setup) blocked the
// admin dashboard itself (Print Pricing Settings, Custom Workbook
// orders) after a night of testing, because normal page loads each
// make several GETs. GET/HEAD reads now get a generous bucket;
// writes keep a tighter one, and the sensitive endpoints below
// (contact, payment create/cod) keep their strict limits. Payment
// verify gets its own bucket sized for the confirmation polling
// (up to 15 retries per payment) — verify is idempotent and
// HMAC-checked, so polling must never throttle itself. The Razorpay
// webhook is deliberately NOT rate-limited: its HMAC signature is
// its auth, and Razorpay retries non-2xx responses, so throttling
// it would cause duplicate delivery attempts.
const apiReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 1000, // reads per IP per window — admin pages must never block
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});
const apiWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 300, // writes per IP per window
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5, // 5 contact messages per IP per window
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many messages. Please try again later, or email support@padhaixpress.in." },
});
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10, // 10 payment attempts per IP per window (create-order, cod-order)
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many payment attempts. Please try again later." },
});
const paymentVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  // Confirmation polling retries verify up to 15 times per payment;
  // 60 allows several payments' polling per window without blocking
  // a paying customer from confirming their own order.
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many payment attempts. Please try again later." },
});

// CORS — allowlist only, never '*' with credentials.
// Development: the Vite dev server. Production: the live site (both
// apex and www). Extra origins can be added with ALLOWED_ORIGINS
// (comma-separated) without a code change. Requests with no Origin
// header (curl, server-to-server, mobile apps) are allowed.
const allowedOrigins = [
  'http://localhost:5173',
  'https://padhaixpress.in',
  'https://www.padhaixpress.in',
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : []),
];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));


// The Razorpay webhook needs the RAW request body to verify its
// signature, so this path is parsed with express.raw() BEFORE the
// JSON parser below. Middleware runs in registration order: the
// raw parser claims the webhook request first, and the JSON
// parser skips any request a previous parser already handled
// (req._body), so the other routes are unaffected.
app.use('/api/payment/webhook', express.raw({ type: 'application/json' }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Health check — registered before listen, like every other route.
// (It used to sit after app.listen(), which worked only because
// Express registers routes lazily; route registration belongs here.)
app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

// Serve the built React frontend from the same app (single Hostinger
// Node.js deployment: website + API on padhaixpress.in). When the
// frontend build is absent (backend-only run), / stays a plain
// health response so the deployment is still verifiable.
// Hostinger publishes only the Backend root directory, so the deploy
// build writes the frontend into Backend/public; ../frontend/dist is
// the local-dev fallback.
const frontendDist = fs.existsSync(path.join(__dirname, "public", "index.html"))
  ? path.join(__dirname, "public")
  : path.join(__dirname, "..", "frontend", "dist");
const frontendIndex = path.join(frontendDist, "index.html");
const hasFrontend = fs.existsSync(frontendIndex);

// Per-page canonical injection (Search Console "Google chose different
// canonical" fix, 2026-12-31): the built index.html carries ONE static
// canonical pointing at the homepage, so every SPA route initially told
// Google "my canonical is the homepage". The SEOHead script rewrites it
// after load, but Google does not always use the rewritten value. So the
// server now stamps each known public route's own canonical (and og:url)
// into the initial HTML. Host matches sitemap.xml/robots.txt exactly:
// https://www.padhaixpress.in. Homepage canonical only for "/"; other
// (private/unknown) routes get no canonical/og:url rather than a wrong one.
const CANONICAL_ORIGIN = "https://www.padhaixpress.in";
const PUBLIC_CANONICAL_PATHS = new Set([
  "/",
  "/workbook",
  "/notes",
  "/capstone-diary",
  "/project",
  "/about",
  "/contact",
  "/terms",
  "/privacy",
  "/shipping",
  "/cancellation",
]);
let cachedIndexHtml = null;
function renderIndexHtml(requestPath) {
  if (cachedIndexHtml === null) {
    cachedIndexHtml = fs.readFileSync(frontendIndex, "utf8");
  }
  const normalized =
    requestPath.length > 1 ? requestPath.replace(/\/+$/, "") : requestPath;
  let html = cachedIndexHtml;
  if (PUBLIC_CANONICAL_PATHS.has(normalized)) {
    const url = CANONICAL_ORIGIN + (normalized === "/" ? "/" : normalized);
    html = html
      .replace(
        /<link\s+rel="canonical"[^>]*>/i,
        `<link rel="canonical" href="${url}">`
      )
      .replace(
        /<meta\s+property="og:url"[^>]*>/i,
        `<meta property="og:url" content="${url}">`
      );
  } else {
    html = html
      .replace(/<link\s+rel="canonical"[^>]*>\s*/i, "")
      .replace(/<meta\s+property="og:url"[^>]*>\s*/i, "");
  }
  return html;
}
if (hasFrontend) {
  // index:false so "/" also goes through the SPA fallback below and gets
  // its canonical stamped the same way as every other route.
  // Cache headers (mobile speed): Vite's hashed /assets/* files never
  // change under the same name, so they are immutable for a year.
  // Images/fonts have stable names, so they get a week — long enough
  // to make repeat visits fast, short enough that a replaced photo
  // shows up. sw.js and the manifest must always revalidate so a new
  // service worker is picked up immediately.
  app.use(express.static(frontendDist, {
    index: false,
    setHeaders(res, filePath) {
      const urlPath = filePath.slice(frontendDist.length).split(path.sep).join("/");
      if (urlPath.startsWith("/assets/")) {
        res.set("Cache-Control", "public, max-age=31536000, immutable");
      } else if (/\.(?:jpe?g|png|webp|avif|gif|svg|ico|woff2?)$/i.test(urlPath)) {
        res.set("Cache-Control", "public, max-age=604800");
      } else if (/\/(?:sw\.js|site\.webmanifest)$/.test(urlPath)) {
        res.set("Cache-Control", "no-cache");
      } else {
        res.set("Cache-Control", "public, max-age=3600");
      }
    },
  }));
} else {
  app.get("/", (req, res) => {
    res.send("server is working well!");
  });
}

// Rate limits apply to the API surface only, not the health check.
// Reads and writes use separate buckets (see limiter definitions).
app.use("/api/", (req, res, next) =>
  req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS"
    ? apiReadLimiter(req, res, next)
    : apiWriteLimiter(req, res, next)
);
app.use("/api/contact", contactLimiter);
app.use("/api/payment/create-order", paymentLimiter);
app.use("/api/payment/cod-order", paymentLimiter);
app.use("/api/payment/verify", paymentVerifyLimiter);

app.use("/api/auth", authRouter);
app.use("/api/profile", profileRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/waste-collection", wasteCollectionRoutes);
app.use("/api/print", require("./routes/printRoutes"));
app.use("/api/lab-pricing", require("./routes/labPricingRoutes"));
app.use("/api/announcement", require("./routes/announcementRoutes"));
app.use("/api/contact", require("./routes/contactRoutes"));

// SPA fallback: non-API GET routes return the React app so client
// routing works on refresh/deep links. API misses stay JSON 404s.
if (hasFrontend) {
  app.get(/^(?!\/api\/).*/, (req, res) => {
    // Missing asset files (e.g. a stale tab requesting a hashed JS chunk
    // removed by a newer deploy) must 404 — returning index.html for a
    // .js request crashes the module loader and shows a blank page.
    if (req.path.startsWith("/assets/") || /\.[a-z0-9]+$/i.test(req.path)) {
      return res.status(404).send("Not found");
    }
    // req.path is only compared against the fixed whitelist above; it is
    // never reflected into the HTML (no XSS/header injection surface).
    res.set("Cache-Control", "no-cache");
    res.type("html").send(renderIndexHtml(req.path));
  });
}

// Error handling middleware. Stack traces are logged server-side
// (for debugging) but never sent to the client in production — a
// production response is only the generic message, so internal
// paths, library names and query details cannot leak.
app.use((err, req, res, next) => {
  console.error(err.stack);
  const status = err.status || 500;
  if (process.env.NODE_ENV === 'production') {
    return res.status(status).json({ error: 'Server error' });
  }
  return res.status(status).json({ error: err.message || 'Server error' });
});

// Start Server. There is no database gate any more: the backend is
// Supabase-only and the Supabase client is created lazily per
// request, so the server boots and listens with no database env at
// all. A request that needs Supabase answers 503 when it is not
// configured. The process still exits non-zero if the HTTP port
// cannot be bound.
const PORT = Number.parseInt(process.env.PORT, 10) || 8080;
const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
server.on('error', (err) => {
  console.error(`Failed to start server on port ${PORT}: ${err.message}`);
  process.exit(1);
});
