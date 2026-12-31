const { createClient } = require("@supabase/supabase-js");

let client;

function getSupabase() {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    const error = new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the server environment."
    );
    error.status = 503;
    throw error;
  }

  client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    },
    global: {
      headers: { "x-application-name": "iceland-transfer-api" }
    }
  });

  return client;
}

module.exports = { getSupabase };
