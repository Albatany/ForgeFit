# ForgeFit privacy policy (draft)

> Draft for the project owner. It describes what the code in this repository does. Have it checked before you
> publish ForgeFit in a store or charge money. Replace every `[placeholder]`.

Last updated: [date]. Contact: [contact email].

## Without an account

ForgeFit works without an account. Everything you enter (profile, plans, sessions, body weight, notes, achievements)
is stored on your device, in the browser or app storage of that device, one separate database per profile. It is
not sent anywhere. Backup files you export are saved where you choose.

## With an optional cloud account

If you create an account, the ForgeFit cloud (hosted on Supabase, region Singapore) stores:

- your email address and a password hash, managed by Supabase Auth;
- your plan: which plan, until when, and how it was obtained;
- payment records for purchases. The current version only runs test payments; no card or bank details are asked for;
- cloud backups, only if you make them (a copy of one local profile, up to the number of versions your plan allows);
- if you join the leaderboards: a public nickname, an avatar you pick, and per-session totals (date, kg times reps,
  number of sets, duration, cardio minutes). Exercise names, notes, individual sets and body data are never sent;
- an audit log of account, payment and admin actions, kept for security.

The web app is served by Vercel. Like any web host, Vercel processes request data such as IP addresses to deliver
the site. ForgeFit does not use analytics, advertising or tracking cookies.

## Your choices

- Leave the leaderboards at any time; you disappear from every board at once. You can also remove all your entries.
- Download everything the cloud holds about you from Account > Your cloud data.
- Delete your cloud account in the app (Account > Delete cloud account). See [account-deletion.md](account-deletion.md).

## Retention

Cloud data is deleted when you delete your account, except payment records, which are kept without your account
link for accounting, and audit log entries, kept for security. [State the retention period you choose.]

## Children

ForgeFit is not meant for children under [age]. Calorie targets for anyone under 18 stay at maintenance.

## Changes

Changes to this policy are published at [URL] with a new date.
