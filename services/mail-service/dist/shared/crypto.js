import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
/**
 * AES-256-GCM-Verschluesselung fuer Mail-Credentials (IMAP/EWS-Passwoerter,
 * OAuth-Tokens). Ciphertext-Format: `v1:<iv-base64>:<tag-base64>:<data-base64>`.
 * Der Key (32 Byte, hex) liegt in data/runtime-config.json (mail.credentialsKey)
 * und wird als ENV in die Mail-Container injiziert.
 *
 * Gleiche Implementierung in services/mail-service/src/shared/crypto.ts —
 * Format-Aenderungen immer an beiden Stellen nachziehen.
 */
const FORMAT_VERSION = "v1";
const IV_LENGTH_BYTES = 12;
const KEY_LENGTH_BYTES = 32;
export class MailCryptoError extends Error {
}
export function generateMailCredentialsKey() {
    return randomBytes(KEY_LENGTH_BYTES).toString("hex");
}
/** True, wenn der Key AES-256-GCM tauglich ist (genau 32 Byte als 64 Hex-Zeichen). */
export function isMailCredentialsKey(keyHex) {
    return typeof keyHex === "string" && /^[0-9a-fA-F]{64}$/.test(keyHex.trim());
}
function parseKey(keyHex) {
    const normalized = keyHex.trim();
    if (!isMailCredentialsKey(normalized)) {
        throw new MailCryptoError("Mail credentials key must be 32 bytes hex (64 hex chars).");
    }
    return Buffer.from(normalized, "hex");
}
export function encryptMailSecret(plaintext, keyHex) {
    const key = parseKey(keyHex);
    const iv = randomBytes(IV_LENGTH_BYTES);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [FORMAT_VERSION, iv.toString("base64"), tag.toString("base64"), data.toString("base64")].join(":");
}
export function decryptMailSecret(ciphertext, keyHex) {
    const key = parseKey(keyHex);
    const parts = ciphertext.split(":");
    if (parts.length !== 4 || parts[0] !== FORMAT_VERSION) {
        throw new MailCryptoError("Unsupported mail secret format.");
    }
    const [, ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, "base64");
    const tag = Buffer.from(tagB64, "base64");
    const data = Buffer.from(dataB64, "base64");
    if (iv.length !== IV_LENGTH_BYTES) {
        throw new MailCryptoError("Unsupported mail secret format.");
    }
    try {
        const decipher = createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    }
    catch {
        throw new MailCryptoError("Mail secret decryption failed (wrong key or tampered data).");
    }
}
//# sourceMappingURL=crypto.js.map