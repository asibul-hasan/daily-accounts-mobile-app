// PIN hashing helpers shared by LockScreen, PinSetupModal and ClearDataModal.
//
// Hash format (versioned so old single-round SHA-256 hashes can still be
// verified after an app update):
//   v1:<hex>  =  iterated SHA-256 (key stretching), data = salt + pin
//   <hex>     =  legacy single-round SHA-256(salt + pin)
//
// expo-crypto only exposes digest primitives (no PBKDF2), so we stretch the
// key with many SHA-256 rounds. This makes brute-forcing a 4-digit PIN orders
// of magnitude more expensive than a single hash while staying fast (< ~100ms)
// for the one legitimate verification per unlock.

import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

const PIN_HASH_KEY = '***';
const PIN_SALT_KEY = '***';
const ITERATIONS = 10_000;
const VERSION_PREFIX = 'v1:';

async function sha256(data: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, data);
}

/** Iterated-SHA256 KDF over salt + PIN. */
async function deriveHash(salt: string, pin: string): Promise<string> {
  let h = await sha256(salt + pin);
  for (let i = 1; i < ITERATIONS; i++) {
    h = await sha256(h + salt);
  }
  return VERSION_PREFIX + h;
}

/**
 * Constant-time-ish string comparison to avoid leaking match position.
 * (JS strings aren't zeroized, but this removes the early-exit timing signal.)
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Hash and persist a new PIN (salt is regenerated each time). */
export async function setPin(pin: string): Promise<void> {
  const salt = Crypto.randomUUID();
  const hash = await deriveHash(salt, pin);
  // Write salt first; if either write fails the pair is invalid and verify()
  // will fail closed.
  await SecureStore.setItemAsync(PIN_SALT_KEY, salt);
  await SecureStore.setItemAsync(PIN_HASH_KEY, hash);
}

/** Verify a PIN against the stored hash. Fails closed on any error/absence. */
export async function verifyPin(pin: string): Promise<boolean> {
  try {
    const [storedHash, salt] = await Promise.all([
      SecureStore.getItemAsync(PIN_HASH_KEY),
      SecureStore.getItemAsync(PIN_SALT_KEY),
    ]);
    if (!storedHash || !salt) return false;

    if (storedHash.startsWith(VERSION_PREFIX)) {
      const candidate = await deriveHash(salt, pin);
      return timingSafeEqual(candidate, storedHash);
    }

    // Legacy single-round hash: verify once, then transparently upgrade.
    const legacy = await sha256(salt + pin);
    if (timingSafeEqual(legacy, storedHash)) {
      try {
        await setPin(pin);
      } catch {
        // Upgrade is best-effort; authentication still succeeds.
      }
      return true;
    }
    return false;
  } catch {
    // SecureStore unavailable/corrupt → deny access rather than bypass.
    return false;
  }
}

/** Remove stored PIN credentials. */
export async function deletePin(): Promise<void> {
  await SecureStore.deleteItemAsync(PIN_HASH_KEY);
  await SecureStore.deleteItemAsync(PIN_SALT_KEY);
}

/** True when a PIN credential pair exists. */
export async function hasPin(): Promise<boolean> {
  try {
    const [hash, salt] = await Promise.all([
      SecureStore.getItemAsync(PIN_HASH_KEY),
      SecureStore.getItemAsync(PIN_SALT_KEY),
    ]);
    return Boolean(hash && salt);
  } catch {
    return false;
  }
}
