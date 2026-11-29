#!/usr/bin/env node
// One-shot: creates the first admin account. Run it once on your own machine.
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_... node scripts/create-admin.mjs
// The secret key is read from the environment only for this run and is never written anywhere.
// You type the email and password; nothing is printed back. It refuses to run if an admin already exists.
import readline from 'node:readline';

const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SECRET_KEY for this command only.'); process.exit(1); }
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

function ask(question, hidden = false) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = s => { if (s.includes(question)) process.stdout.write(s); };
    rl.question(question, answer => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  });
}

const existing = await fetch(`${url}/rest/v1/admin_users?select=user_id&limit=1`, { headers }).then(r => r.json());
if (!Array.isArray(existing)) { console.error('Could not read admin_users. Check the URL and key, and that migrations are applied.'); process.exit(1); }
if (existing.length) { console.error('An admin already exists. Add more admins from the database, not with this script.'); process.exit(1); }

const email = await ask('Admin email: ');
const password = await ask('Password (at least 12 characters, not shown): ', true);
const again = await ask('Repeat password: ', true);
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('That is not an email address.'); process.exit(1); }
if (password.length < 12 || password !== again) { console.error('Passwords must match and be at least 12 characters.'); process.exit(1); }

const created = await fetch(`${url}/auth/v1/admin/users`, { method: 'POST', headers, body: JSON.stringify({ email, password, email_confirm: true }) });
const user = await created.json();
if (!created.ok) { console.error(`Could not create the account: ${user.msg || user.message || created.status}. Use an email that has no ForgeFit account yet.`); process.exit(1); }

const granted = await fetch(`${url}/rest/v1/admin_users`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: user.id, note: 'first admin (scripts/create-admin.mjs)' }) });
if (!granted.ok) { console.error('The account was created but could not be made an admin. Check admin_users.'); process.exit(1); }
await fetch(`${url}/rest/v1/audit_log`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify({ actor_kind: 'system', action: 'admin.created', target_user: user.id, details: { by: 'scripts/create-admin.mjs' } }) });

console.log('Admin created. Open https://<your site>/<ADMIN_PATH>/ and sign in. You will set up an authenticator app on the first sign-in.');
