// Admin gate. Runs AFTER `authenticate`, so req.user is already the
// validated Supabase user.
//
// The user's role lives in the Supabase `users` table (the frontend
// reads the same column to pick the dashboard). The role is NEVER taken
// from a request body, a cookie, or the client — only from this
// server-side lookup with the service-role client. Non-admins (and
// users with no row in the table) get 403.
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');

const requireAdmin = async (req, res, next) => {
  if (!req.user?.id) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(503).json({ error: 'Authentication is not configured' });
  }

  let row;
  try {
    const { data, error } = await supabase
      .from('users')
      .select('role')
      .eq('id', req.user.id)
      .maybeSingle();
    if (error) {
      console.error('Admin role lookup failed:', error.message);
      return res.status(503).json({ error: 'Authorization service unavailable' });
    }
    row = data;
  } catch (err) {
    console.error('Admin role lookup failed:', err.message);
    return res.status(503).json({ error: 'Authorization service unavailable' });
  }

  if (row?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  next();
};

module.exports = requireAdmin;
