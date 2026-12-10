// Supabase Auth is the ONE auth system for this app. The frontend signs
// users in with Supabase and sends the access token as a Bearer token;
// this middleware validates it with the service-role client and puts the
// Supabase user on req.user (req.user.id is the Supabase UUID string).
// Nothing here issues or verifies local JWT cookies.
const { getSupabaseAdmin } = require('../utils/supabaseAdmin');

const authenticate = async (req, res, next) => {
  // A missing token is a client error (401) whether or not the
  // server is configured — the config state is only relevant once
  // there is a token to validate.
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return res.status(503).json({ error: 'Authentication is not configured' });
  }

  let data;
  try {
    const result = await supabase.auth.getUser(token);
    if (result.error) return res.status(401).json({ error: 'Invalid token' });
    data = result.data;
  } catch (err) {
    console.error('Authentication service error:', err.message);
    return res.status(503).json({ error: 'Authentication service unavailable' });
  }

  if (!data?.user) return res.status(401).json({ error: 'Invalid token' });

  req.user = data.user;
  req.accessToken = token;
  next();
};

module.exports = authenticate;
