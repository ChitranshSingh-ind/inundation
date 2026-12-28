import crypto from "crypto";

const KEY_LEN = 64;
const SCRYPT_N = 32_768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

/** Pre-computed dummy hash so failed logins spend comparable scrypt time. */
const DUMMY_SALT = "00000000000000000000000000000000";
const DUMMY_HASH = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${DUMMY_SALT}$${"0".repeat(KEY_LEN * 2)}`;

function scryptAsync(
  password: string,
  salt: string,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_LEN, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

function parseStoredHash(storedHash: string): {
  salt: string;
  keyHex: string;
  options: crypto.ScryptOptions;
} | null {
  if (storedHash.startsWith("scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 6) return null;
    const [, nStr, rStr, pStr, salt, keyHex] = parts;
    const N = Number(nStr);
    const r = Number(rStr);
    const p = Number(pStr);
    if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || N < 16_384 || r < 1 || p < 1) {
      return null;
    }
    if (!salt || !keyHex) return null;
    return { salt, keyHex, options: { N, r, p, maxmem: SCRYPT_MAXMEM } };
  }

  // Legacy `<salt>:<keyHex>` format (Node default N=16384, r=8, p=1)
  const parts = storedHash.split(":");
  if (parts.length !== 2) return null;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return null;
  return { salt, keyHex, options: { N: 16_384, r: 8, p: 1, maxmem: SCRYPT_MAXMEM } };
}

/** Hashes a password with a random 16-byte salt using scrypt (N=32768, r=8, p=1). */
export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

/** Verifies a plaintext password in constant time against new or legacy scrypt formats. */
export async function verifyPasswordAsync(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parsed = parseStoredHash(storedHash);
  if (!parsed) return false;

  try {
    const keyBuf = Buffer.from(parsed.keyHex, "hex");
    const derivedBuf = await scryptAsync(password, parsed.salt, parsed.options);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

/** Runs a dummy scrypt verification to mitigate account-enumeration timing leaks. */
export async function consumeDummyPasswordCheck(password: string): Promise<void> {
  await verifyPasswordAsync(password, DUMMY_HASH);
}

/** Sync wrappers kept for CLI scripts/back-compat. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(password, salt, KEY_LEN, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    })
    .toString("hex");
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parsed = parseStoredHash(storedHash);
  if (!parsed) return false;

  try {
    const keyBuf = Buffer.from(parsed.keyHex, "hex");
    const derivedBuf = crypto.scryptSync(password, parsed.salt, KEY_LEN, parsed.options);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}
