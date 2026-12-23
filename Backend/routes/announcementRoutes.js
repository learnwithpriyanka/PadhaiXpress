const express = require('express');
const router = express.Router();
const authenticate = require('../middlewares/authenticate');
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');
const {
  sanitizeAnnouncementItems, loadAnnouncement, clearAnnouncementCache,
} = require('../utils/announcement');

// Announcement bar: public GET (enabled item texts only), admin PUT.
// Admin token on GET also returns allItems (incl. disabled) for the editor.
async function getRole(supabase, userId) {
  const { data } = await supabase.from('users').select('role').eq('id', userId).maybeSingle();
  return data?.role || 'customer';
}

router.get('/', async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { enabled, items, configured } = await loadAnnouncement(supabase);
  const body = {
    enabled,
    items: enabled ? items.filter((i) => i.enabled).map((i) => i.text) : [],
    configured,
  };
  const token = req.headers.authorization?.split(' ')[1];
  if (token && supabase) {
    try {
      const { data } = await supabase.auth.getUser(token);
      if (data?.user && (await getRole(supabase, data.user.id)) === 'admin') body.allItems = items;
    } catch { /* public response still served */ }
  }
  res.json(body);
});

router.put('/', authenticate, async (req, res) => {
  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(503).json({ error: 'Not configured' });
  if ((await getRole(supabase, req.user.id)) !== 'admin')
    return res.status(403).json({ error: 'Admin access required' });
  const clean = sanitizeAnnouncementItems(req.body?.items ?? []);
  if (clean.error) return res.status(400).json({ error: clean.error });
  const patch = {
    id: 1,
    enabled: req.body?.enabled !== false,
    items: clean.items,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase.from('announcement_settings').upsert(patch).select().single();
  if (error)
    return res.status(502).json({
      error: 'Announcement setup incomplete: run Backend/supabase/migrations/007_announcement_bar.sql in Supabase SQL Editor.',
    });
  clearAnnouncementCache();
  res.json({ enabled: data.enabled, allItems: data.items, configured: true });
});

module.exports = router;
