// Membuat js/config.js dari file .env (lokal) atau environment variable (CI/GitHub Actions).
// Pakai: node scripts/build-config.js     (tanpa dependency)
// Tahan salah-tempel: spasi/enter di ujung, tanda kutip, "/" di akhir URL, "Bearer " di depan key.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const env = { ...process.env };
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#') && !env[m[1]]) env[m[1]] = m[2];
  }
}

const fail = (msg) => { console.error('GAGAL: ' + msg); process.exit(1); };
const clean = (v) => String(v || '').replace(/\s+/g, '').replace(/^["']|["']$/g, '');
const pick = (...names) => { for (const n of names) { const v = clean(env[n]); if (v) return v; } return ''; };

let url = pick('SUPABASE_URL');
let key = pick('SUPABASE_ANON_KEY', 'SUPABASE_KEY', 'SUPABASE_PUBLISHABLE_KEY').replace(/^Bearer/i, '');

const missing = [];
if (!url) missing.push('SUPABASE_URL');
if (!key) missing.push('SUPABASE_ANON_KEY');
if (missing.length) {
  fail(missing.join(' & ') + ' kosong/tidak terbaca. Cek: Settings > Secrets and variables > Actions ' +
       '(nama harus persis sama, huruf besar semua, dan tersimpan di repo ini).');
}

// Normalisasi URL: ambil host saja (buang "/" akhir, "/rest/v1", dll.)
try { url = new URL(url).origin; } catch (e) { fail('SUPABASE_URL bukan URL yang valid (harus diawali https://).'); }
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) fail('SUPABASE_URL harus berbentuk https://PROJECT-ID.supabase.co');

// Validasi key: tolak service_role / secret key, terima anon JWT atau publishable key.
if (/^sb_secret_/.test(key)) fail('Ini secret key, bukan publishable/anon. JANGAN dipakai di aplikasi browser.');
if (!/^sb_publishable_/.test(key)) {
  let role;
  try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role; }
  catch (e) { fail('SUPABASE_ANON_KEY bukan JWT anon yang valid (mungkin terpotong saat ditempel).'); }
  if (role !== 'anon') fail(`Key ini berperan "${role}", bukan "anon". JANGAN pakai service_role di aplikasi browser.`);
}

const out = `// DIHASILKAN OTOMATIS oleh scripts/build-config.js -- jangan diedit & jangan di-commit.
window.APP_CONFIG = Object.freeze({
  SUPABASE_URL: ${JSON.stringify(url)},
  SUPABASE_ANON_KEY: ${JSON.stringify(key)}
});
`;
fs.mkdirSync(path.join(root, 'js'), { recursive: true });
fs.writeFileSync(path.join(root, 'js', 'config.js'), out);
console.log('js/config.js dibuat (URL: ' + url + ', key: ' + key.length + ' karakter).');
