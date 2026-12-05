import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "whr_admin";

export function adminToken(password: string): string {
  return createHmac("sha256", password).update("woods-hole-rides-admin-v1").digest("hex");
}

export function isValidAdminToken(token: string | undefined, password: string | undefined): boolean {
  if (!token || !password) return false;
  const expected = adminToken(password);
  const actualBuffer = Buffer.from(token);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actualBuffer, expectedBuffer);
}

export function passwordsMatch(supplied: string, expected: string | undefined): boolean {
  if (!expected) return false;
  const actualBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) {
    timingSafeEqual(expectedBuffer, expectedBuffer);
    return false;
  }
  return timingSafeEqual(actualBuffer, expectedBuffer);
}
