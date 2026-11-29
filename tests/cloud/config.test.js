import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import config from '../../config/plans.json';

// The server charges from the database, the app displays from config/plans.json. They must never drift.
const dir = path.resolve(__dirname, '../../supabase/migrations');
const sql = fs.readdirSync(dir).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');

describe('cloud prices and limits match config/plans.json', () => {
  it('every product has the same plan, interval and prices in the migration', () => {
    for (const p of config.products) {
      const row = new RegExp(`\\('${p.id}', '${p.plan}', '${p.interval}', ${p.prices.IDR}, ${Math.round(p.prices.USD * 100)}, \\d+\\)`);
      expect(sql, p.id).toMatch(row);
    }
  });

  it('QRIS grace days match', () => {
    expect(sql).toContain(`('payments.qris_grace_days', '${config.qrisGraceDays}', true)`);
  });

  it('backup versions per plan match', () => {
    for (const [plan, caps] of Object.entries(config.plans)) {
      expect(sql, plan).toMatch(new RegExp(`\\('${plan}', ${caps.backupVersions}, (true|false)`));
    }
  });
});
