import crypto from "node:crypto";

// Encrypts small secrets (a user's PayFast key and passphrase) before they go in the database.
// AES-256-GCM. The key comes from SECRETS_KEY, or SESSION_SECRET if that isn't set.
const key = () =>
  crypto.createHash("sha256").update(`bluemali:secrets:${process.env.SECRETS_KEY || process.env.SESSION_SECRET}`).digest();

export function seal(text) {
  if (!text) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

// Returns "" if the value is missing or can't be decrypted (for example after the secret changed).
export function unseal(blob) {
  if (!blob) return "";
  try {
    const [iv, tag, data] = blob.split(".").map((p) => Buffer.from(p, "base64"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}
