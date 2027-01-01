const express = require('express');
const router = express.Router();
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');
const { validateContactMessage } = require('../utils/contact');

// POST /api/contact — public contact form.
// Stores into public.contact_messages (migration 008) using the
// service-role client; the table has RLS on with no public policies,
// so browsers can neither read nor write it directly. Rate limiting
// (rate-limit layer removed 2027-01-02 on owner's instruction).
// No mailer is configured
// in this backend (no nodemailer/SMTP env), so storage is the only
// delivery path — when it is unavailable we answer honestly with
// code CONTACT_UNAVAILABLE and the frontend offers a mailto fallback
// instead of claiming success.
router.post('/', async (req, res) => {
  const result = validateContactMessage(req.body);
  if (result.spam) return res.json({ ok: true }); // honeypot: silent drop
  if (result.error) return res.status(400).json({ error: result.error, field: result.field });

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(503).json({
      error: 'Contact form is not available right now. Please email support@padhaixpress.in.',
      code: 'CONTACT_UNAVAILABLE',
    });
  }

  const { error } = await supabase.from('contact_messages').insert(result.value);
  if (error) {
    // Most likely cause before migration 008 is run: table missing.
    // Log the code server-side; never leak DB details to the browser.
    console.error('contact_messages insert failed:', error.code || error.message);
    return res.status(503).json({
      error: 'Contact form is not available right now. Please email support@padhaixpress.in.',
      code: 'CONTACT_UNAVAILABLE',
    });
  }
  return res.status(201).json({ ok: true });
});

module.exports = router;
