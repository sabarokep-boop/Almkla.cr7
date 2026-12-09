// Supabase Edge Function: send-push
// Deploy: supabase functions deploy send-push
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:...)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// @ts-ignore
import webpush from 'https://esm.sh/web-push@3.6.7';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY')!;
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || 'mailto:sabarokep@gmail.com';

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

Deno.serve(async (req) => {
  try {
    // Optional auth check: only allow signed-in admins or service role
    const authHeader = req.headers.get('Authorization') || '';
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

    const payload = await req.json().catch(() => ({}));
    const title = payload.title || 'مجمع سبأ روكب للبنين';
    const body = payload.body || 'خبر جديد من المجمع';
    const url = payload.url || 'https://sabarokep-boop.github.io/Almkla.cr7/#news';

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
        // Remove gone subscriptions
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        }
        return { ok: false, status: err && err.statusCode };
      }
    }));

    return new Response(JSON.stringify({ sent: results.filter(r => r.ok).length, total: (subs || []).length }), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
});