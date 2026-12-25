import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// OWASP scrypt profile. Bound memory per operation and never read work factors from input.
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return ["scrypt-v1", salt.toString("hex"), key.toString("hex")].join("$");
}
export async function verifyPassword(password: string, encoded?: string) {
  const match = encoded?.match(/^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{128})$/);
  const key = await derive(
    password,
    match ? Buffer.from(match[1], "hex") : randomBytes(16),
  );
  return !!match && timingSafeEqual(key, Buffer.from(match[2], "hex"));
}
