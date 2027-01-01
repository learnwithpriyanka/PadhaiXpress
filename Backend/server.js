require("dotenv").config();
const fs = require("fs");
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const {
  apiLimiter,
  contactLimiter,
  paymentLimiter,
  paymentVerifyLimiter,
} = require("./utils/rateLimiters");
const cors = require("cors");

// Import routes
const authRouter = require("./routes/authRoutes");
const profileRoutes = require("./routes/profile"); // Updated path
const paymentRoutes = require("./routes/paymentRoutes");
const wasteCollectionRoutes = require("./routes/wasteCollectionRoutes");

const app = express();

// The app runs behind Hostinger's proxy, so the client IP comes
// from X-Forwarded-For. Trusting exactly one proxy hop makes
// req.ip (and therefore the IP rate limiters) see the real client
// IP instead of the proxy's — without this every visitor shares
// one bucket. Never trust an unbounded chain (spoofable). Payment
// verify does not rely on IP at all any more (per-payment key).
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

// Rate limiting lives in utils/rateLimiters.js (tests mount the
// exact production limiters). Summary: reads 1000/15min/IP, writes
// 300/15min/IP, contact 5, payment create/cod 10 — and payment
// VERIFY exempt from the general bucket with its own generous
// per-payment_id limit, because confirmation polling (15 retries
// + Confirm taps + reload auto-confirm) exhausted the old
// 60/15min/IP verify bucket on 2027-01-02 and a paid order was
// told "rate_limit:429". Verify is auth + HMAC checked and
// idempotent, so generous confirmation limits are safe. The
// Razorpay webhook is deliberately NOT rate-limited: its HMAC
// signature is its auth, and Razorpay retries non-2xx responses.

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
// apiLimiter splits reads/writes and EXEMPTS payment-confirmation
// POSTs from the general bucket; verify routes get only their own
// per-payment limiter below. JSON body parsing already ran above,
// so the verify limiter can key on razorpay_payment_id.
app.use("/api/", apiLimiter);
app.use("/api/contact", contactLimiter);
app.use("/api/payment/create-order", paymentLimiter);
app.use("/api/payment/cod-order", paymentLimiter);
app.use("/api/payment/verify", paymentVerifyLimiter);
app.use("/api/print/orders/:id/verify", paymentVerifyLimiter);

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
