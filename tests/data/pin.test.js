import { describe, it, expect } from 'vitest';
import { hashPin, verifyPin } from '../../src/data/pin.js';

describe('PIN', () => {
  it('pin hash never contains the pin', async () => {
    const record = await hashPin('482915');
    expect(JSON.stringify(record)).not.toContain('482915');
    expect(record.algo).toBe('argon2id');
  });
  it('params stored with hash', async () => {
    const record = await hashPin('1234');
    expect(record.params).toEqual({ memorySize: 19456, iterations: 2, parallelism: 1, hashLength: 32 });
    expect(record.salt).toMatch(/^[0-9a-f]{32}$/);
  });
  it('right pin passes, wrong pin fails', async () => {
    const record = await hashPin('1234');
    expect(await verifyPin('1234', record)).toBe(true);
    expect(await verifyPin('1235', record)).toBe(false);
  });
  it('rejects pins that are not 4 to 8 digits', async () => {
    await expect(hashPin('12')).rejects.toThrow();
    await expect(hashPin('abcd')).rejects.toThrow();
  });
});
