import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newConfirmationCode(): string {
  const bytes = randomBytes(6);
  let code = "WHR-";
  for (let index = 0; index < bytes.length; index += 1) {
    code += ALPHABET[bytes[index]! % ALPHABET.length];
  }
  return code;
}
