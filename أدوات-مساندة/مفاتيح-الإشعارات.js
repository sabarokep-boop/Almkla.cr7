// Run: node أدوات-مساندة/مفاتيح-الإشعارات.js
// Then set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY as Supabase secrets,
// and put the public key into برمجة-الموقع/الإشعارات.js (VAPID_PUBLIC_KEY).
const crypto = require('crypto');
const kp = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const pubJwk = kp.publicKey.export({ format: 'jwk' });
const privJwk = kp.privateKey.export({ format: 'jwk' });
const x = Buffer.from(pubJwk.x, 'base64url');
const y = Buffer.from(pubJwk.y, 'base64url');
const point = Buffer.concat([Buffer.from([4]), x, y]);
const d = Buffer.from(privJwk.d, 'base64url');
function b64u(buf){ return buf.toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
console.log('VAPID_PUBLIC_KEY=' + b64u(point));
console.log('VAPID_PRIVATE_KEY=' + b64u(d));
console.log('VAPID_SUBJECT=mailto:sabarokep@gmail.com');