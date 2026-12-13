/* Push notifications for مجمع سبأ روكب (Web Push / PWA) */
(function () {
  'use strict';
  // Public VAPID key (safe to ship). Private key lives in Supabase secrets.
  var VAPID_PUBLIC_KEY = 'BJuHC_92iAtH0sP_BuTQXLRCtXwkciVrn5eyiW3DpAQtHKqaeRD-3sdjRO6pcwjdzaAV4ww9WAd8_pOOt15grAs';

  function urlBase64ToUint8Array(base64String) {
    var padding = '='.repeat((4 - base64String.length % 4) % 4);
    var base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    var raw = atob(base64);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  var supported = ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);

  async function registerSW() {
    if (!('serviceWorker' in navigator)) return null;
    try { return await navigator.serviceWorker.register('./service-worker.js', { scope: './' }); }
    catch (e) { console.warn('SW register failed', e); return null; }
  }

  async function getSubscription() {
    var reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }

  async function subscribe() {
    if (!supported) throw new Error('not-supported');
    var perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('permission-denied');
    var reg = await navigator.serviceWorker.ready;
    var sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
    // store in Supabase
    try {
      var json = sub.toJSON();
      var keys = json.keys || {};
      if (typeof sb !== 'undefined') {
        await sb.from('push_subscriptions').upsert({
          endpoint: json.endpoint,
          p256dh: keys.p256dh,
          auth: keys.auth,
          user_agent: navigator.userAgent
        }, { onConflict: 'endpoint' });
      }
    } catch (e) { console.warn('store subscription failed', e); }
    return sub;
  }

  async function unsubscribe() {
    var sub = await getSubscription();
    if (sub) {
      try { await sub.unsubscribe(); } catch (e) {}
      if (typeof sb !== 'undefined' && sub.endpoint) {
        try { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); } catch (e) {}
      }
    }
  }

  function status() {
    if (!supported) return 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    return Notification.permission; // 'default' | 'granted'
  }

  // auto-register SW on load
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { registerSW(); });
  }

  // expose
  window.SabaPush = { supported: supported, status: status, subscribe: subscribe, unsubscribe: unsubscribe, getSubscription: getSubscription };
})();