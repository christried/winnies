import { Buffer } from "node:buffer";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// The Discord webhook is kept only encrypted (#623, spec #603): AES-256-GCM under the key of DISCORD_WEBHOOK_KEY, with
// the Winnie's id as the additional data, so a sealed webhook opens only on its own Winnie's row. Pure: the caller hands
// the key (`env.DISCORD_WEBHOOK_KEY` through `webhookKey`), and the unit test its own.

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
// What a sealed webhook starts with: the format's version, so a later one can be told apart.
const VERSION = "v1";
// 32 bytes in base64: 43 characters and one "=".
const KEY_BASE64 = /^[A-Z0-9+/]{43}=$/i;

/** The key, read once out of its base64. */
export type WebhookKey = Buffer & { readonly __webhookKey: true };

/**
 * Whether a value is a webhook key: 32 bytes in base64, as `openssl rand -base64 32` writes them.
 * @param value the variable's value
 * @returns true for a key
 */
export function isWebhookKey(value: string): boolean {
  return KEY_BASE64.test(value) && Buffer.from(value, "base64").length === KEY_BYTES;
}

/**
 * Reads the key out of its base64.
 * @param value the variable's value
 * @returns the key; throws for anything but 32 bytes in base64
 */
export function webhookKey(value: string): WebhookKey {
  if (!isWebhookKey(value))
    throw new Error("DISCORD_WEBHOOK_KEY must be 32 bytes in base64");
  return Buffer.from(value, "base64") as WebhookKey;
}

/**
 * Encrypts a webhook for its Winnie's row.
 * @param webhook the webhook's address
 * @param winnieId the Winnie it belongs to: it opens only for this one
 * @param key DISCORD_WEBHOOK_KEY, read by `webhookKey`
 * @returns `v1.<iv>.<ciphertext>.<tag>`, each part in base64url
 */
export function sealWebhook(webhook: string, winnieId: string, key: WebhookKey): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(winnieId, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(webhook, "utf8"),
    cipher.final(),
  ]);
  return [
    VERSION,
    iv,
    ciphertext,
    cipher.getAuthTag(),
  ]
    .map(part => typeof part === "string"
      ? part
      : part.toString("base64url"))
    .join(".");
}

/**
 * Decrypts a webhook sealed by `sealWebhook`.
 * @param sealed what the row holds
 * @param winnieId the Winnie whose row it is
 * @param key DISCORD_WEBHOOK_KEY, read by `webhookKey`
 * @returns the webhook's address; throws when it was sealed under another key or for another Winnie, or was changed
 */
export function openWebhook(sealed: string, winnieId: string, key: WebhookKey): string {
  const [version, iv, ciphertext, tag, ...rest] = sealed.split(".");
  if (version !== VERSION || !iv || !ciphertext || !tag || rest.length > 0)
    throw new Error("Not a sealed webhook");
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(iv, "base64url"), { authTagLength: TAG_BYTES });
  decipher.setAAD(Buffer.from(winnieId, "utf8"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
