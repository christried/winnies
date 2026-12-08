import { describe, expect, it } from "vitest";
import { discordPostAddress, discordWebhookProblem, readDiscordWebhook } from "./discord-webhook";

// The Discord notifications' webhook (#623, spec #603): only Discord's own webhook addresses are taken, an invite link
// is told apart, and the Discord module posts nowhere else.

const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcdefghijklmnopqrstuvwxyzXk3Q";
const WEBHOOK = `https://discord.com/api/webhooks/118912345678901234/${TOKEN}`;

describe("discordWebhookProblem", () => {
  it.each([
    ["discord.com", WEBHOOK],
    ["discordapp.com", `https://discordapp.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["ptb.discord.com", `https://ptb.discord.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["canary.discord.com", `https://canary.discord.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["ptb.discordapp.com", `https://ptb.discordapp.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["canary.discordapp.com", `https://canary.discordapp.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["a webhook pasted with spaces around it", `  ${WEBHOOK}\n`],
    ["the host in capitals", `https://Discord.com/api/webhooks/118912345678901234/${TOKEN}`],
  ])("takes a webhook on %s", (_case, value) => {
    expect(discordWebhookProblem(value)).toBeNull();
  });

  it.each([
    ["nothing", ""],
    ["spaces only", "   "],
  ])("asks for a webhook when given %s", (_case, value) => {
    expect(discordWebhookProblem(value)).toBe("webhook-required");
  });

  it.each([
    ["discord.gg", "https://discord.gg/kittyspeedruns"],
    ["discord.gg without the scheme", "discord.gg/kittyspeedruns"],
    ["discord.com/invite", "https://discord.com/invite/kittyspeedruns"],
    ["discordapp.com/invite", "https://discordapp.com/invite/kittyspeedruns"],
    ["www.discord.com/invite", "https://www.discord.com/invite/kittyspeedruns"],
  ])("tells an invite link on %s apart", (_case, value) => {
    expect(discordWebhookProblem(value)).toBe("webhook-invite");
  });

  it.each([
    ["another host", `https://example.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["a host that only ends in discord.com", `https://evildiscord.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["a host under discord.com that is not ptb or canary", `https://media.discord.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["Discord's host as a subdomain of another", `https://discord.com.example.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["plain http", `http://discord.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["a port", `https://discord.com:8443/api/webhooks/118912345678901234/${TOKEN}`],
    ["a user in the address", `https://me@discord.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["a channel link", "https://discord.com/channels/118912345678901234/118912345678901235"],
    ["the webhook path without its trailing slash", "https://discord.com/api/webhooks"],
    ["plain http on the right path", `http://discord.com/api/webhooks/kitty/${TOKEN}`],
    ["another host with a broken id", `https://example.com/api/webhooks/kitty/${TOKEN}`],
    ["no address at all", "my webhook"],
    ["the scheme only", "https://"],
  ])("refuses %s", (_case, value) => {
    expect(discordWebhookProblem(value)).toBe("webhook-not-discord");
  });

  it.each([
    ["a webhook without its token", "https://discord.com/api/webhooks/118912345678901234/"],
    ["a webhook with nothing after the path", "https://discord.com/api/webhooks/"],
    ["an id that is no number", `https://discord.com/api/webhooks/kitty/${TOKEN}`],
    ["a token with a character no token has", "https://discord.com/api/webhooks/118912345678901234/to ken!"],
    ["a path past the token", `https://discord.com/api/webhooks/118912345678901234/${TOKEN}/slack`],
    ["a query", `${WEBHOOK}?wait=true`],
    ["a fragment", `${WEBHOOK}#x`],
    ["a ptb address with a broken id", `https://ptb.discord.com/api/webhooks/12ab/${TOKEN}`],
    ["a discordapp.com address with a broken token", "https://discordapp.com/api/webhooks/118912345678901234/%%"],
  ])("calls %s invalid: the start is right, the rest is not", (_case, value) => {
    expect(discordWebhookProblem(value)).toBe("webhook-invalid");
  });
});

describe("readDiscordWebhook", () => {
  it("gives the address as Discord wrote it, trimmed, and its last four characters", () => {
    expect(readDiscordWebhook(`  ${WEBHOOK} `)).toEqual({ url: WEBHOOK, lastFour: "Xk3Q" });
  });

  it("writes the host in lower case", () => {
    expect(readDiscordWebhook(`https://PTB.Discord.com/api/webhooks/118912345678901234/${TOKEN}`)?.url)
      .toBe(`https://ptb.discord.com/api/webhooks/118912345678901234/${TOKEN}`);
  });

  it("reads nothing out of an address it refuses", () => {
    expect(readDiscordWebhook("https://discord.gg/kittyspeedruns")).toBeNull();
  });
});

describe("discordPostAddress", () => {
  it("is the webhook itself when nothing stands in for Discord, as in every shipped build", () => {
    expect(discordPostAddress(WEBHOOK, undefined)).toBe(WEBHOOK);
  });

  it("keeps the webhook's path on the stand-in's origin in the test build", () => {
    expect(discordPostAddress(WEBHOOK, "http://127.0.0.1:3102"))
      .toBe(`http://127.0.0.1:3102/api/webhooks/118912345678901234/${TOKEN}`);
  });

  it.each([
    ["another host", `https://example.com/api/webhooks/118912345678901234/${TOKEN}`],
    ["an invite link", "https://discord.gg/kittyspeedruns"],
  ])("refuses %s, so nothing but Discord is ever posted to", (_case, value) => {
    expect(() => discordPostAddress(value, undefined)).toThrow();
  });
});
