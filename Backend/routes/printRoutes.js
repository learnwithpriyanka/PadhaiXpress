const express = require('express');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const router = express.Router();
const authenticate = require('../middlewares/authenticate');
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');
const { DEFAULT_PRINT_SETTINGS, normalizePrintItems, pricePrintOrder, computePrinterPayout, round2 } = require('../utils/printPricing');

// Print Your Project / Custom Workbook — fully separate from Lab Workbook.
// Server recalculates every price from print_settings; PDFs live in the
// private 'custom-prints' bucket and are only served via signed URLs
// after an owner/role check. COD works without Razorpay; online payment
// fails honestly (503) until Razorpay keys are configured.
const BUCKET = 'custom-prints';
// Same 4 stages as Lab Workbook: placed -> printed -> out_for_delivery
// -> delivered. Legacy internal statuses stay accepted so existing
// orders and the assign-printer flow keep working; the UI only offers
// the 4 stages and maps legacy values onto them for display.
const STATUSES = ['placed','accepted_by_printer','printing','printed','ready_for_dispatch','assigned_to_delivery','picked_up','out_for_delivery','delivered','delivery_failed','cancelled'];
const PRINTER_STATUSES = ['printed','accepted_by_printer','printing','ready_for_dispatch'];
const DELIVERY_STATUSES = ['out_for_delivery','delivered','assigned_to_delivery','picked_up','delivery_failed'];

let razorpayClient = null;
function getRazorpay() {
  if (razorpayClient) return razorpayClient;
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return null;
  razorpayClient = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
  return razorpayClient;
}
async function getRole(supabase, userId) {
  const { data } = await supabase.from('users').select('role').eq('id', userId).maybeSingle();
  return data?.role || 'customer';
}
async function loadSettings(supabase) {
  try {
    const { data, error } = await supabase.from('print_settings').select('*').eq('id', 1).maybeSingle();
    if (error || !data) return { settings: DEFAULT_PRINT_SETTINGS, configured: false };
    return { settings: { ...DEFAULT_PRINT_SETTINGS, ...data }, configured: true };
  } catch { return { settings: DEFAULT_PRINT_SETTINGS, configured: false }; }
}
const migrationHint = 'Print feature setup incomplete: admin must run Backend/supabase/migrations/003_print_your_project.sql in Supabase SQL Editor.';

const stripPrinterRates = (settings) =>
  Object.fromEntries(Object.entries(settings).filter(([k]) => !k.startsWith('printer_')));


// Printer privacy (Navnit, 2027-01-01): printer sees book/print specs,
// order ID and own payout only — never customer name/address/phone/email,
// user_id, or what the customer was charged. Admin sees everything.
const PRINTER_HIDDEN = ['total_amount','price_breakdown','delivery_name','phone','address','city','state','pincode','landmark','user_id','payment_method','payment_status','razorpay_order_id','razorpay_payment_id','razorpay_signature','assigned_delivery_id'];
function stripForPrinter(o, items) {
  const rest = { ...o };
  for (const k of PRINTER_HIDDEN) delete rest[k];
  return { ...rest, items: Array.isArray(items)
    ? items.map(({ printingCharge, bindingCharge, lineTotal, ratePerPage, ...item }) => item)
    : items };
}

router.get('/settings', async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.json({ settings: stripPrinterRates(DEFAULT_PRINT_SETTINGS), configured: false });
  const { settings, configured } = await loadSettings(supabase);
  // Printer payout rates are margin-private: only an admin token sees them.
  let isAdmin = false;
  const token = req.headers.authorization?.split(' ')[1];
  if (token) {
    try {
      const { data } = await supabase.auth.getUser(token);
      if (data?.user) isAdmin = (await getRole(supabase, data.user.id)) === 'admin';
    } catch { /* public settings still served */ }
  }
  res.json({ settings: isAdmin ? settings : stripPrinterRates(settings), configured });
});

router.put('/settings', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  if ((await getRole(supabase, req.user.id)) !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  const allowed = Object.keys(DEFAULT_PRINT_SETTINGS);
  const patch = { id: 1, updated_at: new Date().toISOString() };
  for (const k of allowed) {
    if (req.body?.[k] !== undefined) {
      const v = Number(req.body[k]);
      if (!Number.isFinite(v) || v < 0) return res.status(400).json({ error: `${k} must be a non-negative number` });
      patch[k] = v;
    }
  }
  let { data, error } = await supabase.from('print_settings').upsert(patch).select().single();
  if (error && /printer_/.test(error.message || '')) {
    // Migration 005 not run yet — save customer prices, warn about payout rates.
    const { printer_bw_single_rate, printer_bw_double_rate, printer_colour_single_rate,
      printer_colour_double_rate, printer_binding_tape, printer_binding_spiral,
      printer_binding_book, printer_binding_none, ...patchWithoutPrinter } = patch;
    ({ data, error } = await supabase.from('print_settings').upsert(patchWithoutPrinter).select().single());
    if (!error) return res.json({ settings: { ...DEFAULT_PRINT_SETTINGS, ...data },
      warning: 'Customer prices saved. Printer payout rates need migration 005_printer_payout.sql run in Supabase.' });
  }
  if (error) return res.status(502).json({ error: migrationHint });
  res.json({ settings: { ...DEFAULT_PRINT_SETTINGS, ...data } });
});

// Create order. Body: { items:[{fileName,storagePath,pages,copies,bindingType,colourMode,sideType}],
// address:{fullName,phone,address,city,state,pincode,landmark}, paymentMethod:'cod'|'online' }
router.post('/orders', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Ordering is not configured yet.' });
  const norm = normalizePrintItems(req.body?.items);
  if (norm.error) return res.status(400).json({ error: norm.error });
  // PDFs must be uploaded under the caller's own folder — no borrowing files.
  for (const it of norm.value) {
    if (!it.storagePath.startsWith(`${req.user.id}/`))
      return res.status(400).json({ error: 'Uploaded PDF does not belong to your account.' });
  }
  const a = req.body?.address || {};
  for (const f of ['fullName','phone','address','city','state','pincode'])
    if (!String(a[f] || '').trim()) return res.status(400).json({ error: `Please fill ${f}.` });
  if (!/^[6-9]\d{9}$/.test(String(a.phone).replace(/\D/g,'').slice(-10)))
    return res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
  if (!/^\d{6}$/.test(String(a.pincode).trim()))
    return res.status(400).json({ error: 'Enter a valid 6-digit PIN code.' });
  const orderKind = req.body?.orderKind === 'capstone_diary' ? 'capstone_diary' : 'custom_print';
  const paymentMethod = req.body?.paymentMethod === 'online' ? 'online' : 'cod';
  const razorpay = paymentMethod === 'online' ? getRazorpay() : null;
  if (paymentMethod === 'online' && !razorpay)
    return res.status(503).json({ error: 'Online payment is not configured yet. Please choose Cash on Delivery.' });

  const { settings } = await loadSettings(supabase);
  const priced = pricePrintOrder(norm.value, settings);
  const orderCode = 'PX-PRINT-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const row = {
    user_id: req.user.id, order_code: orderCode,
    pdf_file_url: JSON.stringify(norm.value.map(i => i.storagePath)),
    pages: norm.value.reduce((s,i)=>s+i.pages*i.copies,0),
    binding_type: norm.value[0].bindingType,
    items: priced.items, price_breakdown: { subtotal: priced.subtotal, processingCharge: priced.processingCharge, deliveryCharge: priced.deliveryCharge, tax: priced.tax },
    delivery_name: a.fullName, phone: a.phone, address: a.address,
    city: a.city, state: a.state, pincode: a.pincode, landmark: a.landmark || null,
    payment_method: paymentMethod, payment_status: paymentMethod === 'cod' ? 'cod_pending' : 'pending',
    status: 'placed', total_amount: priced.total, order_kind: orderKind,
  };
  let { data: order, error } = await supabase.from('custom_workbook_orders').insert(row).select().single();
  if (error && /order_kind/.test(error.message || '')) {
    // Migration 004 not run yet — place the order anyway, kind unrecorded.
    const { order_kind, ...rowWithoutKind } = row;
    ({ data: order, error } = await supabase.from('custom_workbook_orders').insert(rowWithoutKind).select().single());
    if (!error && order) order = { ...order, order_kind: orderKind };
  }
  if (error) { console.error('print order insert', error.message); return res.status(502).json({ error: migrationHint }); }

  if (paymentMethod === 'cod') return res.status(201).json({ order, priced });
  try {
    const rzpOrder = await razorpay.orders.create({ amount: Math.round(priced.total*100), currency: 'INR', receipt: orderCode });
    await supabase.from('custom_workbook_orders').update({ razorpay_order_id: rzpOrder.id }).eq('id', order.id);
    return res.status(201).json({ order: { ...order, razorpay_order_id: rzpOrder.id }, priced,
      razorpay: { order_id: rzpOrder.id, amount: rzpOrder.amount, currency: 'INR', key_id: process.env.RAZORPAY_KEY_ID } });
  } catch (e) {
    await supabase.from('custom_workbook_orders').update({ payment_status: 'failed' }).eq('id', order.id);
    return res.status(502).json({ error: 'Could not start online payment. Your order is saved — pay via COD or retry.', orderId: order.id });
  }
});

router.post('/orders/:id/verify', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin(); const razorpay = getRazorpay();
  if (!supabase || !razorpay) return res.status(503).json({ error: 'Online payment is not configured yet.' });
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body || {};
  if (!razorpay_payment_id || !razorpay_order_id)
    return res.status(400).json({ error: 'Missing payment details.' });
  const { data: order } = await supabase.from('custom_workbook_orders').select('*').eq('id', req.params.id).maybeSingle();
  if (!order || order.user_id !== req.user.id) return res.status(404).json({ error: 'Order not found.' });
  if (order.payment_status === 'paid') return res.json({ order, alreadyPaid: true }); // idempotent
  if (order.razorpay_order_id !== razorpay_order_id) return res.status(400).json({ error: 'Payment does not match this order.' });
  // Signature is checked and logged, but a mismatch never dead-ends
  // a genuinely captured payment: the server-side Razorpay fetch
  // below (captured + order + exact amount, own order) is proof.
  const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const expected = crypto.createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(razorpay_signature || ''));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    console.error('Print checkout signature mismatch (recovering via Razorpay fetch):', razorpay_payment_id);
  }
  let payment;
  try {
    payment = await razorpay.payments.fetch(razorpay_payment_id);
  } catch (e) {
    return res.status(502).json({ error: 'Could not confirm the payment with Razorpay. Please try again.' });
  }
  if (payment.status !== 'captured' || payment.order_id !== razorpay_order_id ||
      Number(payment.amount) !== Math.round(Number(order.total_amount)*100)) {
    // Do not mark 'failed': a captured-late payment must stay
    // confirmable on retry.
    return res.status(400).json({ error: 'Payment not captured for this order amount.' });
  }
  const { data: updated } = await supabase.from('custom_workbook_orders')
    .update({ payment_status: 'paid', razorpay_payment_id, razorpay_signature }).eq('id', order.id).select().single();
  res.json({ order: updated });
});

// Role-scoped list: admin=all, printer=print stage (assigned to me or unassigned),
// delivery=dispatch stage (assigned to me or unassigned), customer=own.
router.get('/orders', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  const role = await getRole(supabase, req.user.id);
  let q = supabase.from('custom_workbook_orders').select('*').order('placed_at', { ascending: false }).limit(300);
  if (role === 'printer') q = q.in('status', ['placed','accepted_by_printer','printing','printed','ready_for_dispatch'])
    .or(`assigned_printer_id.is.null,assigned_printer_id.eq.${req.user.id}`);
  else if (role === 'delivery') q = q.in('status', ['printed','ready_for_dispatch','assigned_to_delivery','picked_up','out_for_delivery','delivery_failed'])
    .or(`assigned_delivery_id.is.null,assigned_delivery_id.eq.${req.user.id}`);
  else if (role !== 'admin') q = q.eq('user_id', req.user.id);
  const { data, error } = await q;
  if (error) return res.status(502).json({ error: migrationHint });
  let orders = data || [];
  if (role === 'admin' || role === 'printer') {
    const { settings } = await loadSettings(supabase);
    orders = orders.map((o) => {
      const payout = computePrinterPayout(o.items, settings);
      const items = Array.isArray(o.items)
        ? o.items.map((it, i) => ({ ...it, printerPayout: payout.perItem[i] ?? 0 }))
        : o.items;
      if (role === 'admin') {
        // Margin = customer printing+binding subtotal minus printer payout
        // (processing/delivery/tax excluded — they are not print margin).
        const subtotal = Number(o.price_breakdown?.subtotal) ||
          (Array.isArray(o.items) ? o.items.reduce((a, it) => a + (Number(it.lineTotal) || 0), 0) : 0);
        return { ...o, items, printerPayout: payout.total, margin: round2(subtotal - payout.total) };
      }
      // Printer must never see what the customer was charged (margin is
      // private). Strip all customer pricing; keep only their own payout.
      return { ...stripForPrinter(o, items), printerPayout: payout.total };
    });
  }
  res.json({ orders, role });
});

router.patch('/orders/:id/status', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  const status = req.body?.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const role = await getRole(supabase, req.user.id);
  const { data: order } = await supabase.from('custom_workbook_orders').select('*').eq('id', req.params.id).maybeSingle();
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const patch = { status, updated_at: new Date().toISOString() };
  if (role === 'admin') { /* any transition */ }
  else if (role === 'printer' && PRINTER_STATUSES.includes(status) &&
           (!order.assigned_printer_id || order.assigned_printer_id === req.user.id))
    patch.assigned_printer_id = req.user.id;
  else if (role === 'delivery' && DELIVERY_STATUSES.includes(status) &&
           (!order.assigned_delivery_id || order.assigned_delivery_id === req.user.id))
    patch.assigned_delivery_id = req.user.id;
  else return res.status(403).json({ error: 'You cannot set this status.' });
  if (status === 'delivered' && order.payment_method === 'cod') patch.payment_status = 'paid';
  const { data, error } = await supabase.from('custom_workbook_orders').update(patch).eq('id', order.id).select().single();
  if (error) return res.status(502).json({ error: migrationHint });
  if (role === 'printer' && data) {
    return res.json({ order: stripForPrinter(data, data.items) });
  }
  res.json({ order: data });
});

router.post('/orders/:id/assign', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  if ((await getRole(supabase, req.user.id)) !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  const patch = {};
  if (req.body?.printerId !== undefined) patch.assigned_printer_id = req.body.printerId || null;
  if (req.body?.deliveryId !== undefined) patch.assigned_delivery_id = req.body.deliveryId || null;
  if (!Object.keys(patch).length) return res.status(400).json({ error: 'Nothing to assign.' });
  const { data, error } = await supabase.from('custom_workbook_orders').update(patch).eq('id', req.params.id).select().single();
  if (error) return res.status(502).json({ error: migrationHint });
  res.json({ order: data });
});

// Staff list for admin assignment dropdowns.
router.get('/staff', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  if ((await getRole(supabase, req.user.id)) !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  const { data } = await supabase.from('users').select('id,email,role').in('role', ['printer','delivery','admin']);
  res.json({ staff: data || [] });
});

// Signed download URL for one book PDF — owner or staff only.
router.get('/orders/:id/files/:index', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  const { data: order } = await supabase.from('custom_workbook_orders').select('*').eq('id', req.params.id).maybeSingle();
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const role = await getRole(supabase, req.user.id);
  if (order.user_id !== req.user.id && !['admin','printer','delivery'].includes(role))
    return res.status(403).json({ error: 'Not allowed.' });
  const item = Array.isArray(order.items) ? order.items[Number(req.params.index)] : null;
  if (!item?.storagePath) return res.status(404).json({ error: 'File not found for this order.' });
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(item.storagePath, 600, { download: item.fileName });
  if (error) return res.status(502).json({ error: 'Could not create download link. ' + migrationHint });
  res.json({ url: data.signedUrl });
});

module.exports = router;
