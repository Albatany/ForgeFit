import { describe, it, expect } from 'vitest';
import { parseAuthFragment } from '../../src/cloud/redirect.js';

describe('email link fragments', () => {
  it('reads tokens and the link type', () => {
    expect(parseAuthFragment('#access_token=a.b.c&refresh_token=r1&expires_in=3600&type=recovery'))
      .toEqual({ access_token: 'a.b.c', refresh_token: 'r1', type: 'recovery' });
  });
  it('reads an error from an expired link', () => {
    expect(parseAuthFragment('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'))
      .toEqual({ error: 'Email link is invalid or has expired', code: 'otp_expired' });
  });
  it('ignores ordinary app routes', () => {
    for (const h of ['', '#overview', '#exercise/barbell-bench-press', '#access_token=only']) expect(parseAuthFragment(h)).toBeNull();
  });
});
