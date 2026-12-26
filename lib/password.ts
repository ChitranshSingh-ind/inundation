import crypto from "crypto";

const KEY_LEN = 64;

/** Pre-computed dummy salt:hash so failed logins spend comparable scrypt time. */
const DUMMY_SALT = "00000000000000000000000000000000";
const DUMMY_HASH = `${DUMMY_SALT}:${"0".repeat(KEY_LEN * 2)}`;

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_LEN, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/** Hashes a password with a random 16-byte salt using async Node scrypt. */
export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt);
  return `${salt}:${derived.toString("hex")}`;
}

/** Verifies a plaintext password against a stored salt:hash string in constant time without blocking the event loop. */
export async function verifyPasswordAsync(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = await scryptAsync(password, salt);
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
  const derived = crypto.scryptSync(password, salt, KEY_LEN).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, KEY_LEN);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}
