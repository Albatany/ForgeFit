// Remind web users to download a backup: never backed up after 5 sessions, or 30+ days and new sessions since.
export function needsBackupReminder({ lastBackupAt, sessions, now = new Date() }) {
  if (!lastBackupAt) return sessions.length >= 5;
  const days = (now - new Date(lastBackupAt)) / 86400000;
  return days >= 30 && sessions.some(s => (s.createdAt || '') > lastBackupAt);
}
