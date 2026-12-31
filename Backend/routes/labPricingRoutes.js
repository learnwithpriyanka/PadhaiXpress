const express = require('express');
const router = express.Router();
const authenticate = require('../middlewares/authenticate');
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');
const { DEFAULT_LAB_SETTINGS, loadLabSettings, clearLabSettingsCache, sanitizeOfferText, maxDiscountPercent } = require('../utils/pricing');

// Lab Workbook pricing settings. Customer fields are public (the book
// list/cart/checkout all read them so the price is identical everywhere);
// printer payout rates are margin-private and only returned to
// admin/printer tokens.
const stripPrinterRates = (settings) =>
  Object.fromEntries(Object.entries(settings).filter(([k]) => !k.startsWith('printer_')));

async function getRole(supabase, userId) {
  const { data } = await supabase.from('users').select('role').eq('id', userId).maybeSingle();
  return data?.role || 'customer';
}

// Max discount across all books for the home banner, computed
// server-side from products.discount_percent (cached 30s). If the
// column/table is unavailable, fall back to the global discount.
let maxDiscountCache = { value: null, at: 0, key: '' };
async function loadMaxDiscountPercent(supabase, settings) {
  const key = `${settings.discount_enabled}|${settings.discount_percent}`;
  if (maxDiscountCache.value !== null && maxDiscountCache.key === key && Date.now() - maxDiscountCache.at < 30000)
    return maxDiscountCache.value;
  let value;
  try {
    const { data, error } = await supabase.from('products').select('discount_percent');
    value = error ? maxDiscountPercent(settings, []) : maxDiscountPercent(settings, data || []);
  } catch { value = maxDiscountPercent(settings, []); }
  maxDiscountCache = { value, at: Date.now(), key };
  return value;
}

router.get('/settings', async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.json({ settings: { ...stripPrinterRates(DEFAULT_LAB_SETTINGS), max_discount_percent: maxDiscountPercent(DEFAULT_LAB_SETTINGS, []) }, configured: false });
  const { settings, configured } = await loadLabSettings(supabase);
  const withMax = { ...settings, max_discount_percent: await loadMaxDiscountPercent(supabase, settings) };
  let staff = false;
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const { data } = await supabase.auth.getUser(token);
      if (data?.user) staff = ['admin', 'printer'].includes(await getRole(supabase, data.user.id));
    } catch { /* public settings still served */ }
  }
  res.json({ settings: staff ? withMax : stripPrinterRates(withMax), configured });
});

router.put('/settings', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  if ((await getRole(supabase, req.user.id)) !== 'admin')
    return res.status(403).json({ error: 'Admin access required' });
  const patch = { id: 1, updated_at: new Date().toISOString() };
  if (req.body?.discount_enabled !== undefined)
    patch.discount_enabled = req.body.discount_enabled === true || req.body.discount_enabled === 'true';
  if (req.body?.offer_banner_enabled !== undefined)
    patch.offer_banner_enabled = req.body.offer_banner_enabled === true || req.body.offer_banner_enabled === 'true';
  if (req.body?.offer_title !== undefined)
    patch.offer_title = sanitizeOfferText(req.body.offer_title, 80);
  if (req.body?.offer_coupon_code !== undefined)
    patch.offer_coupon_code = sanitizeOfferText(req.body.offer_coupon_code, 30).toUpperCase();
  for (const k of Object.keys(DEFAULT_LAB_SETTINGS)) {
    if (['discount_enabled', 'offer_banner_enabled', 'offer_title', 'offer_coupon_code'].includes(k)) continue;
    if (req.body?.[k] !== undefined) {
      const v = Number(req.body[k]);
      if (!Number.isFinite(v) || v < 0 || (k === 'discount_percent' && v > 100))
        return res.status(400).json({ error: `${k} must be a non-negative number` });
      patch[k] = v;
    }
  }
  let { data, error } = await supabase.from('lab_pricing_settings').upsert(patch).select().single();
  let note = '';
  // discount columns may not exist yet (migrations 010/011 not run):
  // save the rest instead of failing, and tell admin what is pending.
  if (error && /(discount_(percent|enabled)|offer_)/.test(error.message || '')) {
    const { discount_percent, discount_enabled, offer_banner_enabled, offer_title, offer_coupon_code, ...rest } = patch;
    ({ data, error } = await supabase.from('lab_pricing_settings').upsert(rest).select().single());
    if (!error) note = 'Discount/Offer banner save karne ke liye Supabase me migration 010 + 011 + 012 ka SQL chalao.';
  }
  if (error)
    return res.status(502).json({
      error: 'Lab pricing setup incomplete: run Backend/supabase/migrations/006_lab_workbook_pricing.sql in Supabase SQL Editor.',
    });
  clearLabSettingsCache();
  res.json({ settings: { ...DEFAULT_LAB_SETTINGS, ...data }, configured: true, note });
});

module.exports = router;
