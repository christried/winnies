import { describe, expect, it } from "vitest";
import { translatorFor } from "../../tests/support/translator";
import { discordMessage } from "./discord";
import { discordCompletePost, discordWonPost } from "./discord-posts";

// The Discord notifications' posts (#624, spec #603): a Won and the first Complete, in the Owner's language, each with
// the Share Link on its own line so that Discord unfolds the Preview Card, and with mentions off.

const LINK = "https://winnies.example/s/kitty-vs-the-world-x7k2qp";

const WON = {
  game: "Hades",
  condition: "",
  challengeSeconds: 52 * 60 + 40,
  won: 3,
  total: 8,
  winnie: "Kitty vs. the world",
  link: LINK,
};

const COMPLETE = {
  winnie: "Kitty vs. the world",
  challenges: 8,
  totalSeconds: 14 * 3600 + 32 * 60 + 7,
  link: LINK,
};

describe("the post of a Won", () => {
  it("names the Challenge, its Challenge Timer, the progress and the Winnie, with the Share Link", () => {
    expect(discordWonPost(translatorFor("en"), WON)).toBe(
      `Hades is Won in Kitty vs. the world! Challenge Timer 0:52:40 · 3 / 8 won.\n${LINK}`,
    );
  });

  it("names the Win Condition with the game when the Challenge has one", () => {
    expect(discordWonPost(translatorFor("en"), { ...WON, condition: "Heat 16 clear" })).toBe(
      `Hades (Heat 16 clear) is Won in Kitty vs. the world! Challenge Timer 0:52:40 · 3 / 8 won.\n${LINK}`,
    );
  });

  it("speaks German", () => {
    expect(discordWonPost(translatorFor("de"), { ...WON, condition: "Heat 16 clear" })).toBe(
      `Hades (Heat 16 clear) ist gewonnen in Kitty vs. the world! Challenge-Timer 0:52:40 · 3 / 8 gewonnen.\n${LINK}`,
    );
  });

  it("a Challenge Timer that never ran says 00:00", () => {
    expect(discordWonPost(translatorFor("en"), { ...WON, challengeSeconds: 0 })).toContain("Challenge Timer 00:00 ·");
  });
});

describe("the post of the first Complete", () => {
  it("names the Winnie, how many Challenges it had and its Total Timer, with the Share Link", () => {
    expect(discordCompletePost(translatorFor("en"), COMPLETE)).toBe(
      `Kitty vs. the world is Complete! All 8 Challenges Won, Total Timer 14:32:07.\n${LINK}`,
    );
  });

  it("says one Challenge as one", () => {
    expect(discordCompletePost(translatorFor("en"), { ...COMPLETE, challenges: 1, totalSeconds: 125 })).toBe(
      `Kitty vs. the world is Complete! Its one Challenge is Won, Total Timer 02:05.\n${LINK}`,
    );
  });

  it("speaks German", () => {
    expect(discordCompletePost(translatorFor("de"), COMPLETE)).toBe(
      `Kitty vs. the world ist fertig! Alle 8 Challenges gewonnen, Gesamt-Timer 14:32:07.\n${LINK}`,
    );
    expect(discordCompletePost(translatorFor("de"), { ...COMPLETE, challenges: 1 })).toBe(
      `Kitty vs. the world ist fertig! Ihre eine Challenge ist gewonnen, Gesamt-Timer 14:32:07.\n${LINK}`,
    );
  });
});

describe("mentions", () => {
  it("a name with @everyone or a mention is posted as written, and the message lets it ping no one", () => {
    const content = discordWonPost(translatorFor("en"), {
      ...WON,
      game: "@everyone <@118912345678901234>",
      winnie: "@here run",
    });

    expect(content).toBe(`@everyone <@118912345678901234> is Won in @here run! Challenge Timer 0:52:40 · 3 / 8 won.\n${LINK}`);
    expect(discordMessage(content)).toEqual({
      content,
      allowed_mentions: { parse: [] },
    });
  });

  it("holds for the Complete's post too", () => {
    const content = discordCompletePost(translatorFor("de"), { ...COMPLETE, winnie: "@everyone" });

    expect(content.startsWith("@everyone ist fertig!")).toBe(true);
    expect(discordMessage(content).allowed_mentions).toEqual({ parse: [] });
  });
});
