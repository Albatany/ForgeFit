# Security policy

## Reporting a vulnerability

Please report security problems privately through GitHub: **Security > Report a vulnerability** on this repository.
Do not open a public issue. Include what you found, how to reproduce it, and what an attacker could do with it.
You will get an answer within a week. There is no paid bug bounty.

## Scope

In scope: this repository's code, the Supabase migrations and Edge Functions, and the hosted web app.

Please do not:

- access, change or delete other people's data, even to prove a point; use two accounts of your own;
- run load tests, spam sign-ups or brute-force sign-in;
- look for or publish the admin panel's location.

## How ForgeFit protects data

- Training data stays on the device unless the user turns on a cloud feature.
- Every cloud table has row level security; tests in `supabase/tests` check that one user cannot read or change
  another's rows or raise their own plan.
- Secret keys live only in Supabase and in the hosting provider's environment. Built files are checked for keys
  before release (`npm run check:build`).
- Plan tokens are signed with Ed25519; the private key never leaves Supabase Vault.
- Payment webhooks are HMAC-signed and applied once. Payments in current releases are sandbox only.
- The admin panel needs a password and a TOTP code, locks out repeated failures, and logs every change.
