// Pre-deploy gate for the built files (dist/ and admin-dist/): no secret keys, no private keys,
// no service-role tokens, no admin path, and payments still in sandbox mode. Exits 1 on any finding.
import fs from 'node:fs';
import path from 'node:path';

const roots = ['dist', 'admin-dist'].filter(d => fs.existsSync(d));
if (!roots.length) { console.error('Build first: no dist/ or admin-dist/.'); process.exit(1); }
const adminPath = (process.env.ADMIN_PATH || '').replace(/^\/+|\/+$/g, '');
const rules = [
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{8,}/],
  ['service role reference', /service_role|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Vercel or GitHub token', /\b(vercel_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,})\b/],
];
const files = roots.flatMap(function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
});
const findings = [];
for (const file of files) {
  const text = fs.readFileSync(file).toString('latin1');
  for (const [name, re] of rules) if (re.test(text)) findings.push(`${file}: ${name}`);
  if (adminPath.length >= 16 && text.includes(adminPath)) findings.push(`${file}: admin path`);
  for (const jwt of text.match(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+/g) || []) {
    try { if (JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url')).role === 'service_role') findings.push(`${file}: service-role JWT`); } catch { /* not a JWT */ }
  }
}
if ((process.env.VITE_PAYMENTS_MODE || 'sandbox') !== 'sandbox') findings.push('VITE_PAYMENTS_MODE is not "sandbox"');
if (findings.length) { console.error(`Build check failed:\n- ${findings.join('\n- ')}`); process.exit(1); }
console.log(`Build check passed: ${files.length} files in ${roots.join(', ')}; no secrets${adminPath ? ', no admin path' : ''}; payments in sandbox.`);
