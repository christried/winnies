import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isWebhookKey, openWebhook, sealWebhook, webhookKey } from "./webhook-cipher";

// The Discord webhook is kept only encrypted (#623, spec #603): AES-256-GCM under DISCORD_WEBHOOK_KEY, bound to its
// Winnie. Made-up keys: never a real one.
const KEY = webhookKey(randomBytes(32).toString("base64"));
const WEBHOOK = "https://discord.com/api/webhooks/118912345678901234/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-Xk3Q";
const WINNIE = "00000000-0000-4000-8000-000000000001";
const OTHER_WINNIE = "00000000-0000-4000-8000-000000000002";

function sealed(webhook: string): string {
  return sealWebhook(webhook, WINNIE, KEY);
}

describe("sealing a webhook", () => {
  it("opens again to the same address with the same key for the same Winnie", () => {
    expect(openWebhook(sealWebhook(WEBHOOK, WINNIE, KEY), WINNIE, KEY)).toBe(WEBHOOK);
  });

  it("holds nothing of the address readable", () => {
    const sealed = sealWebhook(WEBHOOK, WINNIE, KEY);

    for (const part of [
      "discord",
      "webhooks",
      "118912345678901234",
      "Xk3Q",
    ])
      expect(sealed).not.toContain(part);
  });

  it("is different each time, also for the same address", () => {
    expect(sealWebhook(WEBHOOK, WINNIE, KEY)).not.toBe(sealWebhook(WEBHOOK, WINNIE, KEY));
  });

  it("does not open with another key", () => {
    const other = webhookKey(randomBytes(32).toString("base64"));

    expect(() => openWebhook(sealWebhook(WEBHOOK, WINNIE, KEY), WINNIE, other)).toThrow();
  });

  it("does not open for another Winnie, so a sealed webhook cannot be moved to another row", () => {
    expect(() => openWebhook(sealWebhook(WEBHOOK, WINNIE, KEY), OTHER_WINNIE, KEY)).toThrow();
  });

  it("does not open once a character of it is changed", () => {
    const [version, iv, ciphertext, tag] = sealed(WEBHOOK).split(".") as [string, string, string, string];
    // The first character of the ciphertext: all six of its bits are the ciphertext's, unlike a last one's.
    const changed = `${ciphertext[0] === "A"
      ? "B"
      : "A"}${ciphertext.slice(1)}`;

    expect(() => openWebhook([version, iv, changed, tag].join("."), WINNIE, KEY)).toThrow();
  });

  it("does not open what it did not seal", () => {
    expect(() => openWebhook(WEBHOOK, WINNIE, KEY)).toThrow();
  });
});

describe("the key", () => {
  it("is 32 bytes in base64", () => {
    expect(isWebhookKey(randomBytes(32).toString("base64"))).toBe(true);
  });

  it.each([
    [
      "16 bytes",
      randomBytes(16).toString("base64"),
    ],
    [
      "33 bytes",
      randomBytes(33).toString("base64"),
    ],
    ["no base64", "not a key at all, but long enough to look like one!!"],
    ["nothing", ""],
  ])("is not %s", (_case, value) => {
    expect(isWebhookKey(value)).toBe(false);
    expect(() => webhookKey(value)).toThrow();
  });
});
