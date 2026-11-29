import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { createProfile, openRepo, _resetForTests } from '../../src/data/registry.js';
import { importLegacyV1 } from '../../src/data/backup.js';
import { sessionVolume } from '../../src/domain/stats.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

describe('tools/legacy-export output', () => {
  beforeEach(async () => { await _resetForTests(); });

  it('exporter output imports with the same counts and volume as the 1.x app export', async () => {
    const fromH2 = read('../fixtures/h2-export/forgefit-1x-account-1.json');
    const fromApp = read('../fixtures/v1-export-demo.json');
    const repo = await openRepo((await createProfile({ displayName: 'H2' })).id);
    const result = await importLegacyV1(repo, fromH2);
    expect(result).toMatchObject({ plans: fromApp.plans.length, sessions: fromApp.sessions.length, weights: fromApp.weights.length, warnings: [] });
    const volume = (await repo.sessions.list()).reduce((sum, s) => sum + sessionVolume(s), 0);
    expect(volume).toBeCloseTo(fromApp.sessions.reduce((sum, s) => sum + Number(s.volume), 0), 6);
  });
});
