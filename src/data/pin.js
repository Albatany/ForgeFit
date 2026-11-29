// A PIN only locks the profile screen on a shared device; it does not encrypt the data at rest.
// Argon2id with the OWASP minimum profile (19 MiB, 2 passes, 1 lane).
const PARAMS = { memorySize: 19456, iterations: 2, parallelism: 1, hashLength: 32 };
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = text => Uint8Array.from(text.match(/../g).map(h => parseInt(h, 16)));

export async function hashPin(pin) {
  if (!/^\d{4,8}$/.test(pin)) throw new Error('PIN must be 4 to 8 digits');
  const { argon2id } = await import('hash-wasm');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await argon2id({ password: pin, salt, ...PARAMS, outputType: 'hex' });
  return { algo: 'argon2id', salt: hex(salt), params: { ...PARAMS }, hash };
}

export async function verifyPin(pin, record) {
  if (!record || record.algo !== 'argon2id') return false;
  const { argon2id } = await import('hash-wasm');
  const hash = await argon2id({ password: String(pin), salt: unhex(record.salt), ...record.params, outputType: 'hex' });
  let diff = hash.length ^ record.hash.length;
  for (let i = 0; i < Math.min(hash.length, record.hash.length); i++) diff |= hash.charCodeAt(i) ^ record.hash.charCodeAt(i);
  return diff === 0;
}
