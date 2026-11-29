import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { createProfile, openRepo, _resetForTests } from '../../src/data/registry.js';
import { exportProfile, importBackup, importLegacyV1, detectBackup } from '../../src/data/backup.js';
import { sessionVolume } from '../../src/domain/stats.js';

const fixture = name => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
const fresh = async (name = 'A') => openRepo((await createProfile({ displayName: name })).id);

describe('backup and legacy import', () => {
  beforeEach(async () => { await _resetForTests(); });

  it('imports 1.x export counts and volumes', async () => {
    const v1 = fixture('v1-export-demo.json');
    const repo = await fresh();
    const result = await importLegacyV1(repo, v1);
    expect(result).toMatchObject({ plans: 3, sessions: 20, weights: 8 });
    const sessions = await repo.sessions.list();
    const total = sessions.reduce((sum, s) => sum + sessionVolume(s), 0);
    const v1Total = v1.sessions.reduce((sum, s) => sum + Number(s.volume), 0);
    expect(total).toBeCloseTo(v1Total, 6);
    expect((await repo.weights.list()).map(w => w.weightKg)).toEqual(v1.weights.map(w => Number(w.weightKg)));
    const me = await repo.profile.get();
    expect(me).toMatchObject({ weeklyGoal: v1.user.weeklyGoal, demoLoaded: true });
  });

  it('keeps 1.x text, dates and goals exactly', async () => {
    const v1 = fixture('v1-export-custom.json');
    const repo = await fresh();
    await importLegacyV1(repo, v1);
    const [plan] = await repo.plans.list();
    expect(plan).toMatchObject({ name: 'Full <b>body</b>', notes: 'Line one\nLine two', focus: 'Full body' });
    expect(plan.exercises.map(e => [e.exerciseId, e.sets, e.reps, e.restSeconds])).toEqual([['deadlift', 3, 5, 180], ['push-up', 2, 15, 60]]);
    const [session] = await repo.sessions.list();
    expect(session).toMatchObject({ name: 'Deadlift day', date: '2026-11-02', durationMinutes: 55, notes: 'Felt strong', kind: 'strength', source: 'v1' });
    expect(session.sets.map(s => [s.exerciseId, s.reps, s.weightKg])).toEqual([['deadlift', 5, 120.5], ['deadlift', 5, 122.5], ['push-up', 15, 0]]);
    expect(await repo.profile.get()).toMatchObject({ weeklyGoal: 3, targetWeightKg: 78 });
    expect(JSON.stringify(await exportProfile(repo))).not.toContain('custom@example.test');
  });

  it('imports unknown legacy exercise as placeholder', async () => {
    const v1 = fixture('v1-export-custom.json');
    v1.sessions[0].sets[0].exerciseId = 999;
    const repo = await fresh();
    const result = await importLegacyV1(repo, v1);
    const [session] = await repo.sessions.list();
    expect(session.sets).toHaveLength(3);
    expect(session.sets[0]).toMatchObject({ exerciseId: 'legacy-999', legacyName: 'Deadlift' });
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('round trip export import is lossless', async () => {
    const source = await fresh('Source');
    await importLegacyV1(source, fixture('v1-export-demo.json'));
    const exported = await exportProfile(source);
    expect(exported).toMatchObject({ app: 'ForgeFit', format: 2 });
    const target = await fresh('Target');
    await importBackup(target, exported, { mode: 'replace' });
    const again = await exportProfile(target);
    const strip = x => ({ ...x, exportedAt: null, profile: { ...x.profile, displayName: null, createdAt: null } });
    expect(strip(again)).toEqual(strip(exported));
  });

  it('rejects files that are not ForgeFit exports', async () => {
    const repo = await fresh();
    expect(detectBackup({ hello: 1 })).toBe('unknown');
    expect(detectBackup(fixture('v1-export-demo.json'))).toBe('v1');
    await expect(importBackup(repo, { app: 'Other', format: 2 })).rejects.toThrow(/ForgeFit/);
    await expect(importBackup(repo, { app: 'ForgeFit', format: 99 })).rejects.toThrow(/newer/);
  });

  it('skips invalid records instead of failing the whole import', async () => {
    const v1 = fixture('v1-export-custom.json');
    v1.weights.push({ id: 99, measuredOn: 'not-a-date', weightKg: 80 }, { id: 98, measuredOn: '2026-11-03', weightKg: 9000 });
    const repo = await fresh();
    const result = await importLegacyV1(repo, v1);
    expect(result.weights).toBe(1);
    expect(result.warnings.join(' ')).toMatch(/weight/i);
  });
});
