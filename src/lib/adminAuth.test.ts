import { generateKeyPairSync, createVerify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { adminToken, isValidAdminToken, passwordsMatch } from "@/lib/adminAuth";
import { createServiceAccountJwt, normalizePrivateKey } from "@/lib/googleAuth";

describe("admin password", () => {
  it("accepts the signed cookie and rejects a lookalike", () => {
    const token = adminToken("correct horse");
    expect(isValidAdminToken(token, "correct horse")).toBe(true);
    expect(isValidAdminToken(token, "wrong horse")).toBe(false);
    expect(isValidAdminToken(undefined, "correct horse")).toBe(false);
    expect(passwordsMatch("correct horse", "correct horse")).toBe(true);
    expect(passwordsMatch("nope", "correct horse")).toBe(false);
    expect(passwordsMatch("correct horse", undefined)).toBe(false);
  });
});

describe("Google service account JWT", () => {
  it("normalizes escaped newlines and signs a token the public key can verify", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const escaped = privateKey.replace(/\n/g, "\\n");
    expect(normalizePrivateKey(`"${escaped}"`)).toBe(privateKey.trim());

    const jwt = createServiceAccountJwt("sheets@example.iam.gserviceaccount.com", escaped, 1_700_000_000);
    const [header, payload, signature] = jwt.split(".");
    expect(header).toBeTruthy();
    expect(payload).toBeTruthy();
    expect(signature).toBeTruthy();
    const body = JSON.parse(Buffer.from(payload!, "base64url").toString());
    expect(body.iss).toBe("sheets@example.iam.gserviceaccount.com");
    expect(body.scope).toContain("spreadsheets");

    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${header}.${payload}`);
    verifier.end();
    expect(verifier.verify(publicKey, Buffer.from(signature!, "base64url"))).toBe(true);
  });
});
