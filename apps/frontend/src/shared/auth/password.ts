import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";

const cost = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, cost, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(32).toString("hex");
  const key = await derive(password, salt);

  return `scrypt-v1$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  encoded: string,
): Promise<boolean> {
  const [version, salt, value] = encoded.split("$");

  if (
    version !== "scrypt-v1" ||
    !/^[a-f0-9]{64}$/.test(salt ?? "") ||
    !/^[a-f0-9]{128}$/.test(value ?? "")
  )
    return false;

  return timingSafeEqual(
    await derive(password, salt),
    Buffer.from(value, "hex"),
  );
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
