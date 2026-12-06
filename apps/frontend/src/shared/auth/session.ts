import "server-only";

import { AdminError } from "@/shared/utils/admin-error";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";

import { getMysqlPool } from "@/shared/database/mysql";
import { hashToken, verifyPassword } from "@/shared/auth/password";
import { loginSchema } from "@/shared/types/admin";

const cookieName =
  process.env.NODE_ENV === "production" ? "__Host-jm_admin" : "jm_admin";
const lifetime = 8 * 60 * 60;
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
// Valid fixed hash ensures unknown accounts also perform the password derivation.
const dummyHash = `scrypt-v1$${"0".repeat(64)}$${"0".repeat(128)}`;

export async function currentAdmin() {
  const token = (await cookies()).get(cookieName)?.value;

  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;

  const result = await getMysqlPool().query<{ id: string; email: string }>(
    `SELECT a.id, a.email FROM admin_sessions s JOIN admin_accounts a ON a.id=s.account_id
     WHERE s.token_hash=$1 AND s.expires_at > now()`,
    [hashToken(token)],
  );

  return result.rows[0] ?? null;
}

export async function requireAdmin() {
  const admin = await currentAdmin();

  if (!admin)
    throw new AdminError("Your session has expired. Please sign in again.");

  return admin;
}

export async function requireAdminPage() {
  const admin = await currentAdmin();

  if (!admin) {
    const { redirect } = await import("next/navigation");
    return redirect("/admin/login");
  }

  return admin;
}

export async function assertSameOrigin() {
  const h = await headers();
  const configured = process.env.ADMIN_ORIGIN?.trim();

  if (!configured)
    throw new AdminError("Admin access requires ADMIN_ORIGIN configuration.");

  const expected = new URL(configured);

  if (
    (process.env.NODE_ENV === "production" && expected.protocol !== "https:") ||
    h.get("origin") !== expected.origin
  ) {
    throw new AdminError(
      "This request could not be verified. Reload and try again.",
    );
  }
}

export async function login(input: unknown) {
  await assertSameOrigin();
  const values = loginSchema.parse(input);
  const pool = getMysqlPool();
  // A shared global gate also bounds distributed attempts using different email addresses.
  for (const key of ["global", `email:${values.email}`]) {
    const client = await pool.connect();
    let attempts: number;
    try {
      await client.query("BEGIN");
    await client.query(
      `INSERT INTO admin_login_attempts(key_hash) VALUES($1)
       ON DUPLICATE KEY UPDATE
       attempts=CASE WHEN admin_login_attempts.window_start < now()-INTERVAL 15 MINUTE THEN 1 ELSE admin_login_attempts.attempts+1 END,
       window_start=CASE WHEN admin_login_attempts.window_start < now()-INTERVAL 15 MINUTE THEN now() ELSE admin_login_attempts.window_start END`,
      [hashToken(key)],
    );

      attempts = (await client.query<{ attempts: number }>("SELECT attempts FROM admin_login_attempts WHERE key_hash=$1", [hashToken(key)])).rows[0].attempts;
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }

    if (attempts > (key === "global" ? 100 : 5))
      throw new AdminError(
        "Too many sign-in attempts. Please try again in 15 minutes.",
      );
  }

  const result = await pool.query<{ id: string; password_hash: string }>(
    "SELECT id, password_hash FROM admin_accounts WHERE email=$1",
    [values.email],
  );
  const account = result.rows[0];
  const valid = await verifyPassword(
    values.password,
    account?.password_hash ?? dummyHash,
  );

  if (!account || !valid) throw new AdminError("Invalid email or password.");

  const jar = await cookies();
  const old = jar.get(cookieName)?.value;
  const token = randomBytes(32).toString("hex");
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    // Serialize login with password reset so stale credentials cannot mint a new session.
    const locked = await client.query<{ password_hash: string }>(
      "SELECT password_hash FROM admin_accounts WHERE id=$1 FOR UPDATE",
      [account.id],
    );

    if (locked.rows[0]?.password_hash !== account.password_hash)
      throw new AdminError("Invalid email or password.");

    if (old)
      await client.query("DELETE FROM admin_sessions WHERE token_hash=$1", [
        hashToken(old),
      ]);
    await client.query(
      "INSERT INTO admin_sessions(token_hash, account_id, expires_at) VALUES($1,$2,now()+INTERVAL 8 HOUR)",
      [hashToken(token), account.id],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  jar.set(cookieName, token, { ...cookieOptions, maxAge: lifetime });
}

export async function logout() {
  await assertSameOrigin();
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;

  if (token)
    await getMysqlPool().query(
      "DELETE FROM admin_sessions WHERE token_hash=$1",
      [hashToken(token)],
    );
  jar.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
}
