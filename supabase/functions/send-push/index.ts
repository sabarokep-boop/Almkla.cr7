// Supabase Edge Function: send-push
// Deploy: supabase functions deploy send-push
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...),
//          ADMIN_EMAILS (comma separated list of admin accounts allowed to send)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// @ts-ignore
import webpush from 'https://esm.sh/web-push@3.6.7';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY')!;
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:sabarokep@gmail.com';
const ADMIN_EMAILS = (Deno.env.get('ADMIN_EMAILS') || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://sabarokep-boop.github.io',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Returns the signed-in admin, or null. */
async function requireAdmin(req: Request) {
  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  if (ADMIN_EMAILS.length === 0) return null; // safe default: nobody may send

  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) return null;
  const email = (data.user.email || '').toLowerCase();
  if (!ADMIN_EMAILS.includes(email)) return null;
  return data.user;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);

  try {
    const admin = await requireAdmin(req);
    if (!admin) return json({ error: 'unauthorized' }, 401);

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const payload = await req.json().catch(() => ({}));
    const title = String(payload.title || 'مجمع سبأ روكب للبنين').slice(0, 120);
    const body = String(payload.body || 'خبر جديد من المجمع').slice(0, 500);
    const defaultUrl = 'https://sabarokep-boop.github.io/Almkla.cr7/#news';
    let url = defaultUrl;
    if (typeof payload.url === 'string') {
      try {
        const u = new URL(payload.url);
        const okHosts = ['sabarokep-boop.github.io', 'sabarokeb.com', 'www.sabarokeb.com'];
        if (u.protocol === 'https:' && okHosts.includes(u.hostname)) url = u.toString();
      } catch (_) {}
    }

    const { data: subs, error } = await supabase.from('push_subscriptions').select('*');
    if (error) throw error;

    const message = JSON.stringify({ title, body, url });

    const results = await Promise.all((subs || []).map(async (s: any) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          message
        );
        return { ok: true };
      } catch (err: any) {
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        }
        return { ok: false, status: err && err.statusCode };
      }
    }));

    return json({ sent: results.filter((r) => r.ok).length, total: (subs || []).length });
  } catch (e) {
    return json({ error: 'request-failed' }, 500);
  }
});
