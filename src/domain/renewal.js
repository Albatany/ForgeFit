import config from '../../config/plans.json';

const DAY = 86_400_000;

// What to tell someone whose paid plan will not renew by itself (QRIS, or auto-renewal switched off):
// a reminder in the last days before it ends, then the grace period. Nothing else, and never a countdown.
export function renewalNotice(ent, now = Date.now()) {
  if (!ent || ent.plan === 'free' || ent.lifetime || ent.renews || !ent.periodEnd) return null;
  const end = Date.parse(ent.periodEnd);
  const grace = ent.graceUntil ? Date.parse(ent.graceUntil) : end;
  if (now >= end) return now < grace ? { kind: 'grace', until: ent.graceUntil } : null;
  return end - now <= config.renewalReminderDays * DAY ? { kind: 'reminder', on: ent.periodEnd } : null;
}
