import { describe, it, expect, beforeEach } from 'vitest';
import { createProfile, listProfiles, deleteProfile, openRepo, _resetForTests } from '../../src/data/registry.js';

const plan = (name = 'Push') => ({ name, focus: 'Push', notes: '', exercises: [{ exerciseId: 'barbell-bench-press', sets: 3, reps: 8, restSeconds: 90 }] });
const session = (date = '2026-11-20') => ({ name: 'Push', date, durationMinutes: 45, notes: '', sets: [{ exerciseId: 'barbell-bench-press', reps: 8, weightKg: 60 }] });

describe('local profiles', () => {
  beforeEach(async () => { await _resetForTests(); });

  it('creates and lists profiles', async () => {
    await createProfile({ displayName: 'Ana' });
    await createProfile({ displayName: 'Budi' });
    expect((await listProfiles()).map(p => p.displayName).sort()).toEqual(['Ana', 'Budi']);
  });

  it('repo bound to profile ignores other profile ids', async () => {
    const a = await createProfile({ displayName: 'A' });
    const b = await createProfile({ displayName: 'B' });
    const repoA = await openRepo(a.id), repoB = await openRepo(b.id);
    const saved = await repoA.plans.save(plan());
    await repoA.sessions.save(session());
    expect(await repoB.plans.list()).toEqual([]);
    expect(await repoB.sessions.list()).toEqual([]);
    expect(await repoB.plans.get(saved.id)).toBeUndefined();
    await repoB.plans.remove(saved.id);
    await repoB.plans.save({ ...plan('Hijack'), id: saved.id });
    expect((await repoA.plans.get(saved.id)).name).toBe('Push');
  });

  it('deleteProfile removes only its database', async () => {
    const a = await createProfile({ displayName: 'A' });
    const b = await createProfile({ displayName: 'B' });
    await (await openRepo(a.id)).plans.save(plan());
    await (await openRepo(b.id)).plans.save(plan('Legs'));
    await deleteProfile(a.id);
    expect((await listProfiles()).map(p => p.id)).toEqual([b.id]);
    expect((await (await openRepo(b.id)).plans.list()).map(p => p.name)).toEqual(['Legs']);
    await expect(openRepo(a.id)).rejects.toThrow(/profile/i);
  });

  it('weights upsert keeps one entry per date', async () => {
    const repo = await openRepo((await createProfile({ displayName: 'A' })).id);
    await repo.weights.upsert({ date: '2026-11-01', weightKg: 80 });
    await repo.weights.upsert({ date: '2026-11-01', weightKg: 79.5 });
    await repo.weights.upsert({ date: '2026-11-08', weightKg: 79 });
    const list = await repo.weights.list();
    expect(list.map(w => [w.date, w.weightKg])).toEqual([['2026-11-01', 79.5], ['2026-11-08', 79]]);
  });

  it('deleting a plan keeps sessions', async () => {
    const repo = await openRepo((await createProfile({ displayName: 'A' })).id);
    const p = await repo.plans.save(plan());
    await repo.sessions.save({ ...session(), planId: p.id });
    await repo.plans.remove(p.id);
    expect(await repo.sessions.list()).toHaveLength(1);
  });

  it('sessions list newest first and profile row has defaults', async () => {
    const repo = await openRepo((await createProfile({ displayName: 'A', sex: 'female' })).id);
    await repo.sessions.save(session('2026-11-01'));
    await repo.sessions.save(session('2026-11-20'));
    expect((await repo.sessions.list()).map(s => s.date)).toEqual(['2026-11-20', '2026-11-01']);
    const me = await repo.profile.get();
    expect(me).toMatchObject({ displayName: 'A', sex: 'female', weeklyGoal: 4, prefs: { trainingMode: 'visual', bodyModel: 'female', motion: 'auto' } });
  });
});
