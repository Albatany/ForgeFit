import { uuid } from './ids.js';

const now = () => new Date().toISOString();

export function defaultProfile(input = {}) {
  const sex = input.sex === 'male' || input.sex === 'female' ? input.sex : null;
  return {
    id: 'me',
    displayName: (input.displayName || '').trim(),
    sex,
    birthYear: input.birthYear ?? null,
    heightCm: input.heightCm ?? null,
    bodyFatPct: input.bodyFatPct ?? null,
    activityLevel: input.activityLevel ?? 'moderate',
    goal: input.goal ?? 'general',
    weeklyGoal: input.weeklyGoal ?? 4,
    targetWeightKg: input.targetWeightKg ?? null,
    demoLoaded: false,
    prefs: { trainingMode: 'visual', bodyModel: sex ?? 'male', motion: 'auto', currency: null, ...(input.prefs || {}) },
    createdAt: now(),
  };
}

// The only data API the UI uses. Every method touches this profile's database and nothing else.
export function createRepo(db) {
  const table = (name, order) => ({
    list: () => (order ? db[name].orderBy(order).reverse().toArray() : db[name].toArray()),
    get: id => db[name].get(id),
    async save(record) {
      const row = { ...record, id: record.id || uuid(), updatedAt: now(), createdAt: record.createdAt || now() };
      await db[name].put(row);
      return row;
    },
    remove: id => db[name].delete(id),
    clear: () => db[name].clear(),
  });
  const sessions = table('sessions');
  sessions.list = async () => (await db.sessions.toArray()).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return {
    db,
    plans: table('plans', 'updatedAt'),
    sessions,
    weights: {
      list: () => db.weights.orderBy('date').toArray(),
      async upsert({ date, weightKg }) {
        return db.transaction('rw', db.weights, async () => {
          const existing = await db.weights.where('date').equals(date).first();
          const row = { id: existing?.id || uuid(), date, weightKg: Number(weightKg) };
          await db.weights.put(row);
          return row;
        });
      },
      remove: id => db.weights.delete(id),
      clear: () => db.weights.clear(),
    },
    achievements: { list: () => db.achievements.toArray(), put: row => db.achievements.put(row), clear: () => db.achievements.clear() },
    outbox: { add: row => db.outbox.put({ id: uuid(), createdAt: now(), ...row }), list: () => db.outbox.orderBy('createdAt').toArray(), remove: id => db.outbox.delete(id) },
    draft: {
      get: async () => (await db.draft.get('current'))?.value ?? null,
      set: value => db.draft.put({ id: 'current', value }),
      clear: () => db.draft.delete('current'),
    },
    profile: {
      get: () => db.profile.get('me'),
      async update(patch) {
        const current = await db.profile.get('me');
        const next = { ...current, ...patch, prefs: { ...current.prefs, ...(patch.prefs || {}) }, id: 'me' };
        await db.profile.put(next);
        return next;
      },
    },
  };
}
