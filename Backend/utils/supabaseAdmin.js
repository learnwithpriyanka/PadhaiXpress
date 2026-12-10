// Lazy Supabase admin client (service-role key).
//
// The client is created on first use, not at require-time, so a missing
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY does not crash the server at
// boot. Callers get `null` when the env vars are missing and must answer
// with 503 "authentication is not configured" instead of failing
// silently. No fallback values: missing env must fail loudly per request.
const { createClient } = require('@supabase/supabase-js');

let client = null;

function getSupabaseAdmin() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  client = createClient(url, key);
  return client;
}

module.exports = { getSupabaseAdmin };
