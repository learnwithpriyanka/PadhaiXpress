// Print Your Project pricing — pure functions, shared by routes + tests.
// Rates come from the admin-editable print_settings table; these defaults
// (from the old commented-out page) are only a fallback before the
// migration runs. The browser NEVER decides the final amount.
const DEFAULT_PRINT_SETTINGS = {
  bw_single_rate: 1, bw_double_rate: 0.8,
  colour_single_rate: 5, colour_double_rate: 4,
  binding_tape: 30, binding_spiral: 40, binding_book: 60, binding_none: 0,
  processing_charge: 8, delivery_charge: 40,
  free_delivery_threshold: 500, tax_rate_percent: 4,
};
const BINDINGS = ['tape', 'spiral', 'book', 'none'];
const COLOUR_MODES = ['bw', 'colour'];
const SIDES = ['single', 'double'];
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function normalizePrintItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 20)
    return { error: 'Add at least one PDF book (max 20).' };
  const out = [];
  for (const it of items) {
    if (!it || typeof it !== 'object') return { error: 'Each book needs file details.' };
    const pages = Number(it.pages), copies = Number(it.copies ?? 1);
    if (!Number.isInteger(pages) || pages < 1 || pages > 5000)
      return { error: 'Each PDF must have 1–5000 pages.' };
    if (!Number.isInteger(copies) || copies < 1 || copies > 100)
      return { error: 'Copies must be a whole number between 1 and 100.' };
    if (!BINDINGS.includes(it.bindingType)) return { error: 'Choose a valid binding type.' };
    if (!COLOUR_MODES.includes(it.colourMode)) return { error: 'Choose Black & White or Colour.' };
    if (!SIDES.includes(it.sideType)) return { error: 'Choose single-sided or double-sided.' };
    if (typeof it.storagePath !== 'string' || !it.storagePath.trim())
      return { error: 'Each book needs an uploaded PDF.' };
    out.push({
      fileName: String(it.fileName || 'document.pdf').slice(0, 200),
      storagePath: it.storagePath.trim(), pages, copies,
      bindingType: it.bindingType, colourMode: it.colourMode, sideType: it.sideType,
    });
  }
  return { value: out };
}

function pricePrintOrder(items, settings = DEFAULT_PRINT_SETTINGS) {
  const s = { ...DEFAULT_PRINT_SETTINGS, ...(settings || {}) };
  const lines = items.map((it) => {
    const rate = Number(s[`${it.colourMode}_${it.sideType}_rate`]) || 0;
    const printing = round2(it.pages * it.copies * rate);
    const binding = round2((Number(s[`binding_${it.bindingType}`]) || 0) * it.copies);
    return { ...it, ratePerPage: rate, printingCharge: printing, bindingCharge: binding, lineTotal: round2(printing + binding) };
  });
  const subtotal = round2(lines.reduce((a, l) => a + l.lineTotal, 0));
  const processing = round2(s.processing_charge);
  const delivery = subtotal >= Number(s.free_delivery_threshold) ? 0 : round2(s.delivery_charge);
  const tax = round2(((subtotal + processing) * Number(s.tax_rate_percent)) / 100);
  const total = round2(subtotal + processing + delivery + tax);
  return { items: lines, subtotal, processingCharge: processing, deliveryCharge: delivery, tax, total };
}
module.exports = { DEFAULT_PRINT_SETTINGS, BINDINGS, COLOUR_MODES, SIDES, normalizePrintItems, pricePrintOrder, round2 };
