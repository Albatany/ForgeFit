import { describe, it, expect } from 'vitest';
import { parseDecimal, formatInput } from '../src/ui/number.js';
import { setLocale } from '../src/i18n/index.js';

describe('decimal input', () => {
  it('accepts dot or comma as the decimal separator', () => {
    expect(parseDecimal('37.5')).toBe(37.5);
    expect(parseDecimal('37,5')).toBe(37.5);
    expect(parseDecimal(' 120 ')).toBe(120);
  });
  it('treats the last separator as decimal when both appear', () => {
    expect(parseDecimal('1,234.5')).toBe(1234.5);
    expect(parseDecimal('1.234,5')).toBe(1234.5);
  });
  it('rejects text that is not a number', () => {
    expect(Number.isNaN(parseDecimal('abc'))).toBe(true);
    expect(Number.isNaN(parseDecimal(''))).toBe(true);
  });
  it('formats without grouping in the app locale', () => {
    setLocale('en'); expect(formatInput(1250.5)).toBe('1250.5');
    setLocale('id'); expect(formatInput(37.5)).toBe('37,5');
    setLocale('en');
  });
});
