// Announcement bar settings (announcement_settings table, migration 007).
// Defaults shown until the table exists; once configured, stored items
// (even an empty list) win so admin can hide the bar by clearing items.
const DEFAULT_ANNOUNCEMENT_ITEMS = [
  'MAIN GATE DELIVERY',
  'LAB WORKBOOKS',
  'PRINT YOUR PROJECT',
  'CAPSTONE DIARY',
  'VERIFIED NOTES',
  'SAME-DAY PRINT',
].map((text) => ({ text, enabled: true }));

const MAX_ITEMS = 20;
const MAX_TEXT = 80;

// Accepts strings or {text, enabled}; returns clean [{text, enabled}]
// or { error } for invalid shapes.
function sanitizeAnnouncementItems(input) {
  if (!Array.isArray(input)) return { error: 'items must be an array' };
  if (input.length > MAX_ITEMS) return { error: `Maximum ${MAX_ITEMS} announcements allowed` };
  const items = [];
  for (const raw of input) {
    const text = String(typeof raw === 'string' ? raw : raw?.text ?? '')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_TEXT);
    if (!text) continue;
    items.push({ text, enabled: typeof raw === 'object' && raw !== null ? raw.enabled !== false : true });
  }
  return { items };
}

let cache = { value: null, at: 0 };
async function loadAnnouncement(supabase) {
  if (cache.value && Date.now() - cache.at < 30000) return cache.value;
  let result = { enabled: true, items: DEFAULT_ANNOUNCEMENT_ITEMS, configured: false };
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('announcement_settings').select('*').eq('id', 1).maybeSingle();
      if (!error && data) {
        const clean = sanitizeAnnouncementItems(Array.isArray(data.items) ? data.items : []);
        result = { enabled: data.enabled !== false, items: clean.items || [], configured: true };
      }
    } catch { /* defaults */ }
  }
  cache = { value: result, at: Date.now() };
  return result;
}
function clearAnnouncementCache() { cache = { value: null, at: 0 }; }

module.exports = {
  DEFAULT_ANNOUNCEMENT_ITEMS, MAX_ITEMS, MAX_TEXT,
  sanitizeAnnouncementItems, loadAnnouncement, clearAnnouncementCache,
};
