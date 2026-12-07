import { randomInt } from "node:crypto";

// Excludes look-alike characters (0/O, 1/I/L) so codes are easy to read aloud.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Generate a cryptographically secure mess invite code.
 * `Math.random()` is predictable and must not be used for secrets.
 */
export function generateMessCode(length = 8): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return code;
}
