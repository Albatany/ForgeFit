// Builds the source zip from an allowlist of tracked files, then refuses to finish if anything private slipped in.
// Usage: node scripts/make-source-zip.mjs   ->   release/forgefit-<version>-source.zip
// Extra private strings to scan for (for example your name or email) can be passed in ZIP_FORBID, comma separated.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const out = path.resolve('release', `forgefit-${pkg.version}-source.zip`);

const ROOT_FILES = ['README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md', 'CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SECURITY.md',
  'DATA_SOURCES.md', 'PRODUCT.md', 'DESIGN.md', '.env.example', '.gitignore', 'package.json', 'package-lock.json', 'index.html',
  'vite.config.js', 'vitest.config.js', 'playwright.config.js', 'eslint.config.js', 'capacitor.config.json', 'vercel.json',
  'middleware.js', 'ForgeFit-Maskot.png'];
const DIRS = ['src/', 'public/', 'config/', 'scripts/', 'tests/', 'e2e/', 'supabase/', 'admin/', 'api/', 'assets/', 'src-tauri/',
  'tools/legacy-export/', '.github/', 'docs/'];
const DENY = [
  /(^|\/)\.env(?!\.example$)/, /(^|\/)\.vercel\//, /(^|\/)\.git\//, /\.(pem|key|jks|keystore|p12|p8|mobileprovision|cer|crt)$/i,
  /\.(db|mv\.db|trace\.db|sqlite|sqlite3)$/i, /(^|\/)node_modules\//, /(^|\/)(dist|admin-dist|release|test-results|playwright-report)\//,
  /\.log$/i, /^PROGRESS\.md$/, /^docs\/(PUBLISHING|PAYMENTS|PLANS)\.md$/, /^docs\/superpowers\//,
  /(^|\/)\.(claude|superpowers|hallmark|impeccable|idea|vscode)\//, /^src-tauri\/(target|gen)\//, /^(android|ios)\//,
];
const PATTERNS = [
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{8,}/], ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['token', /\b(vercel_[A-Za-z0-9]{20,}|gh[pousr]_[A-Za-z0-9]{30,})\b/], ['home path', /\/home\/[a-z][a-z0-9_-]+\/|C:\\Users\\/],
];
const forbid = [process.env.ADMIN_PATH, ...(process.env.ZIP_FORBID || '').split(',')].map(s => (s || '').trim()).filter(s => s.length >= 4);

const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const files = tracked.filter(f => (ROOT_FILES.includes(f) || DIRS.some(d => f.startsWith(d))) && !DENY.some(re => re.test(f)) && fs.existsSync(f));

const findings = [];
for (const f of files) {
  const text = fs.readFileSync(f).toString('latin1');
  for (const [name, re] of PATTERNS) if (re.test(text)) findings.push(`${f}: ${name}`);
  for (const word of forbid) if (text.toLowerCase().includes(word.toLowerCase())) findings.push(`${f}: forbidden string`);
}
if (findings.length) { console.error(`Zip refused:\n- ${findings.join('\n- ')}`); process.exit(1); }

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.rmSync(out, { force: true });
execFileSync('zip', ['-X', '-q', out, '-@'], { input: files.join('\n') });
console.log(`${path.relative('.', out)}: ${files.length} files, ${(fs.statSync(out).size / 1024 / 1024).toFixed(1)} MB, scan clean${forbid.length ? ` (${forbid.length} extra strings checked)` : ''}.`);
