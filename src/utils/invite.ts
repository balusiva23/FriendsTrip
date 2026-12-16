const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Generates an unambiguous uppercase invite code (excludes 0/O and 1/I/L).
 */
export function generateInviteCode(length = 8): string {
  let result = "";
  const array = new Uint8Array(length);
  if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(array);
    for (let i = 0; i < length; i++) {
      result += INVITE_ALPHABET[array[i] % INVITE_ALPHABET.length];
    }
    return result;
  }

  for (let i = 0; i < length; i++) {
    result += INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)];
  }
  return result;
}

export function normalizeInviteCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
