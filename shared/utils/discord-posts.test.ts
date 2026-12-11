import { describe, expect, it } from "vitest";
import { discordMessage } from "../../server/utils/discord";
import { translatorFor } from "../../tests/support/translator";
import { discordCelebrationPost, discordGiveUpPost, discordLossPost, discordResetPost, discordTestMessage, discordWonPost } from "./discord-posts";

// The Discord notifications' words (#624, spec #603; new words in spec #629): the test message, a Won, the
// Celebration, a Loss and a give up (spec #165), in the Owner's language, each post with the Share Link on its own line so that Discord unfolds the
// Preview Card, and with mentions off.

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

const CELEBRATION = {
  winnie: "Kitty vs. the world",
  last: { game: "Hades", condition: "" },
  challenges: 8,
  totalSeconds: 14 * 3600 + 32 * 60 + 7,
  link: LINK,
};

describe("the test message", () => {
  it("names the Winnie", () => {
    expect(discordTestMessage(translatorFor("en"), "Kitty vs. the world")).toBe(
      "Heyhey, quick little test-test for the connection to your Winnie (Kitty vs. the world)",
    );
    expect(discordTestMessage(translatorFor("de"), "Kitty vs. the world")).toBe(
      "Heyhey, kleiner Testitest zur Anbindung an deine Winnie (Kitty vs. the world)",
    );
  });

  it("leaves the name out while the Winnie has none yet", () => {
    expect(discordTestMessage(translatorFor("en"), null)).toBe(
      "Heyhey, quick little test-test for the connection to your Winnie",
    );
    expect(discordTestMessage(translatorFor("de"), null)).toBe(
      "Heyhey, kleiner Testitest zur Anbindung an deine Winnie",
    );
  });
});

describe("the post of a Won", () => {
  it("names the Challenge, the Winnie, how long it took and the progress, with the Share Link", () => {
    expect(discordWonPost(translatorFor("en"), WON)).toBe(
      `Hades won in Kitty vs. the world! Only took 0:52:40. 3 / 8 Challenges won so far.\n${LINK}`,
    );
    expect(discordWonPost(translatorFor("de"), WON)).toBe(
      `Hades gewonnen in Kitty vs. the world! Hat nur 0:52:40 gedauert. Bisher 3 / 8 Challenges gewonnen.\n${LINK}`,
    );
  });

  it("names the Win Condition with the game when the Challenge has one", () => {
    const withCondition = { ...WON, condition: "Heat 16 clear" };

    expect(discordWonPost(translatorFor("en"), withCondition)).toBe(
      `Hades (Heat 16 clear) won in Kitty vs. the world! Only took 0:52:40. 3 / 8 Challenges won so far.\n${LINK}`,
    );
    expect(discordWonPost(translatorFor("de"), withCondition)).toBe(
      `Hades (Heat 16 clear) gewonnen in Kitty vs. the world! Hat nur 0:52:40 gedauert. Bisher 3 / 8 Challenges gewonnen.\n${LINK}`,
    );
  });

  it("leaves the time out when the Challenge Timer never ran", () => {
    const untimed = { ...WON, condition: "Heat 16 clear", challengeSeconds: 0 };

    expect(discordWonPost(translatorFor("en"), untimed)).toBe(
      `Hades (Heat 16 clear) won in Kitty vs. the world! 3 / 8 Challenges won so far.\n${LINK}`,
    );
    expect(discordWonPost(translatorFor("de"), untimed)).toBe(
      `Hades (Heat 16 clear) gewonnen in Kitty vs. the world! Bisher 3 / 8 Challenges gewonnen.\n${LINK}`,
    );
  });
});

describe("who played a Won (spec #481)", () => {
  it("says no line when nobody played it", () => {
    expect(discordWonPost(translatorFor("en"), { ...WON, playedBy: [] })).toBe(
      `Hades won in Kitty vs. the world! Only took 0:52:40. 3 / 8 Challenges won so far.\n${LINK}`,
    );
    expect(discordWonPost(translatorFor("de"), { ...WON, playedBy: [] })).toBe(
      `Hades gewonnen in Kitty vs. the world! Hat nur 0:52:40 gedauert. Bisher 3 / 8 Challenges gewonnen.\n${LINK}`,
    );
  });

  it("names one Player before the progress", () => {
    expect(discordWonPost(translatorFor("en"), {
      ...WON,
      playedBy: ["Chris"],
    })).toBe(
      `Hades won in Kitty vs. the world! Only took 0:52:40. Played by Chris. 3 / 8 Challenges won so far.\n${LINK}`,
    );
    expect(discordWonPost(translatorFor("de"), {
      ...WON,
      playedBy: ["Chris"],
    })).toBe(
      `Hades gewonnen in Kitty vs. the world! Hat nur 0:52:40 gedauert. Gespielt von Chris. Bisher 3 / 8 Challenges gewonnen.\n${LINK}`,
    );
  });

  it("joins two Players with and", () => {
    expect(discordWonPost(translatorFor("en"), {
      ...WON,
      playedBy: ["Chris", "Lars"],
    })).toContain(
      "Only took 0:52:40. Played by Chris and Lars. 3 / 8 Challenges won so far.",
    );
    expect(discordWonPost(translatorFor("de"), {
      ...WON,
      playedBy: ["Chris", "Lars"],
    })).toContain(
      "Hat nur 0:52:40 gedauert. Gespielt von Chris und Lars. Bisher 3 / 8 Challenges gewonnen.",
    );
  });

  it("joins three Players with commas and and before the last, without a comma before it", () => {
    expect(discordWonPost(translatorFor("en"), {
      ...WON,
      playedBy: ["Chris", "Lars", "Steffi"],
    })).toContain(
      "Played by Chris, Lars and Steffi. 3 / 8",
    );
    expect(discordWonPost(translatorFor("de"), {
      ...WON,
      playedBy: ["Chris", "Lars", "Steffi"],
    })).toContain(
      "Gespielt von Chris, Lars und Steffi. Bisher 3 / 8",
    );
  });

  it("credits the whole team when the Challenge had All", () => {
    expect(discordWonPost(translatorFor("en"), { ...WON, playedBy: "all" })).toContain(
      "Only took 0:52:40. Played by everyone. 3 / 8 Challenges won so far.",
    );
    expect(discordWonPost(translatorFor("de"), { ...WON, playedBy: "all" })).toContain(
      "Hat nur 0:52:40 gedauert. Gespielt von allen. Bisher 3 / 8 Challenges gewonnen.",
    );
  });

  it("says it in an untimed Won too", () => {
    expect(discordWonPost(translatorFor("en"), {
      ...WON,
      challengeSeconds: 0,
      playedBy: ["Chris", "Lars"],
    })).toBe(
      `Hades won in Kitty vs. the world! Played by Chris and Lars. 3 / 8 Challenges won so far.\n${LINK}`,
    );
    expect(discordWonPost(translatorFor("de"), {
      ...WON,
      challengeSeconds: 0,
      playedBy: ["Chris", "Lars"],
    })).toBe(
      `Hades gewonnen in Kitty vs. the world! Gespielt von Chris und Lars. Bisher 3 / 8 Challenges gewonnen.\n${LINK}`,
    );
  });
});

describe("the Celebration", () => {
  it("shouts the Winnie, names the last Challenge, how many there were and the Total Timer, with the Share Link", () => {
    expect(discordCelebrationPost(translatorFor("en"), CELEBRATION)).toBe(
      "🎉🏆🎉 Kitty vs. the world IS DONE! 🎉🏆🎉\n"
      + "Hades was the last one – all 8 Challenges won! 🥳🔥 Total Timer: 14:32:07. GG! 👑✨\n"
      + `${LINK}`,
    );
    expect(discordCelebrationPost(translatorFor("de"), CELEBRATION)).toBe(
      "🎉🏆🎉 Kitty vs. the world IST FERTIG! 🎉🏆🎉\n"
      + "Hades war die letzte – alle 8 Challenges gewonnen! 🥳🔥 Gesamt-Timer: 14:32:07. GG! 👑✨\n"
      + `${LINK}`,
    );
  });

  it("names the last Challenge's Win Condition with its game", () => {
    const post = discordCelebrationPost(translatorFor("en"), {
      ...CELEBRATION,
      last: { game: "Hades", condition: "Heat 16 clear" },
    });

    expect(post).toContain("\nHades (Heat 16 clear) was the last one – all 8 Challenges won!");
  });

  it("says a single Challenge as one, never as all 1 Challenges", () => {
    const single = { ...CELEBRATION, challenges: 1, totalSeconds: 125 };

    expect(discordCelebrationPost(translatorFor("en"), single)).toBe(
      "🎉🏆🎉 Kitty vs. the world IS DONE! 🎉🏆🎉\n"
      + "Hades was the only one – and it’s won! 🥳🔥 Total Timer: 02:05. GG! 👑✨\n"
      + `${LINK}`,
    );
    expect(discordCelebrationPost(translatorFor("de"), single)).toBe(
      "🎉🏆🎉 Kitty vs. the world IST FERTIG! 🎉🏆🎉\n"
      + "Hades war die einzige – und ist gewonnen! 🥳🔥 Gesamt-Timer: 02:05. GG! 👑✨\n"
      + `${LINK}`,
    );
  });

  it("names no game when no Challenge was won to complete it, as after deleting the last Open one", () => {
    const noGame = { ...CELEBRATION, last: null };

    expect(discordCelebrationPost(translatorFor("en"), noGame)).toBe(
      "🎉🏆🎉 Kitty vs. the world IS DONE! 🎉🏆🎉\n"
      + "All 8 Challenges won! 🥳🔥 Total Timer: 14:32:07. GG! 👑✨\n"
      + `${LINK}`,
    );
    expect(discordCelebrationPost(translatorFor("de"), noGame)).toBe(
      "🎉🏆🎉 Kitty vs. the world IST FERTIG! 🎉🏆🎉\n"
      + "Alle 8 Challenges gewonnen! 🥳🔥 Gesamt-Timer: 14:32:07. GG! 👑✨\n"
      + `${LINK}`,
    );
    expect(discordCelebrationPost(translatorFor("en"), { ...noGame, challenges: 1 })).toContain(
      "\nThe one Challenge is won! 🥳🔥 Total Timer: 14:32:07. GG! 👑✨\n",
    );
    expect(discordCelebrationPost(translatorFor("de"), { ...noGame, challenges: 1 })).toContain(
      "\nDie eine Challenge ist gewonnen! 🥳🔥 Gesamt-Timer: 14:32:07. GG! 👑✨\n",
    );
  });
});

describe("who played, in the Celebration (spec #481)", () => {
  it("names every Player of the team before the Total Timer", () => {
    const team = {
      ...CELEBRATION,
      playedBy: ["Chris", "Lars", "Steffi"],
    };

    expect(discordCelebrationPost(translatorFor("en"), team)).toContain(
      "\nHades was the last one – all 8 Challenges won! 🥳🔥 Played by Chris, Lars and Steffi. Total Timer: 14:32:07. GG! 👑✨\n",
    );
    expect(discordCelebrationPost(translatorFor("de"), team)).toContain(
      "\nHades war die letzte – alle 8 Challenges gewonnen! 🥳🔥 Gespielt von Chris, Lars und Steffi. Gesamt-Timer: 14:32:07. GG! 👑✨\n",
    );
  });

  it("names one and two Players, also when no game completed it and for a single Challenge", () => {
    expect(discordCelebrationPost(translatorFor("en"), {
      ...CELEBRATION,
      last: null,
      playedBy: ["Chris"],
    })).toContain(
      "\nAll 8 Challenges won! 🥳🔥 Played by Chris. Total Timer: 14:32:07. GG! 👑✨\n",
    );
    expect(discordCelebrationPost(translatorFor("de"), {
      ...CELEBRATION,
      last: null,
      playedBy: ["Chris", "Lars"],
    })).toContain(
      "\nAlle 8 Challenges gewonnen! 🥳🔥 Gespielt von Chris und Lars. Gesamt-Timer: 14:32:07. GG! 👑✨\n",
    );
    expect(discordCelebrationPost(translatorFor("en"), {
      ...CELEBRATION,
      challenges: 1,
      playedBy: ["Chris", "Lars"],
    })).toContain(
      "\nHades was the only one – and it’s won! 🥳🔥 Played by Chris and Lars. Total Timer: 14:32:07. GG! 👑✨\n",
    );
    expect(discordCelebrationPost(translatorFor("de"), {
      ...CELEBRATION,
      last: null,
      challenges: 1,
      playedBy: ["Chris"],
    })).toContain(
      "\nDie eine Challenge ist gewonnen! 🥳🔥 Gespielt von Chris. Gesamt-Timer: 14:32:07. GG! 👑✨\n",
    );
  });

  it("says no line without Players", () => {
    expect(discordCelebrationPost(translatorFor("en"), { ...CELEBRATION, playedBy: [] })).toBe(
      discordCelebrationPost(translatorFor("en"), CELEBRATION),
    );
    expect(discordCelebrationPost(translatorFor("de"), { ...CELEBRATION, playedBy: [] })).toBe(
      discordCelebrationPost(translatorFor("de"), CELEBRATION),
    );
  });
});

const LOSS = {
  game: "Hades",
  condition: "",
  losses: 3,
  winnie: "Kitty vs. the world",
  link: LINK,
};

describe("the post of a Loss", () => {
  it("names the Challenge, the Winnie and the Loss's number, with the Share Link", () => {
    expect(discordLossPost(translatorFor("en"), LOSS)).toBe(
      `💀 Hades in Kitty vs. the world: Loss #3. Keep going!
${LINK}`,
    );
    expect(discordLossPost(translatorFor("de"), LOSS)).toBe(
      `💀 Hades in Kitty vs. the world: Niederlage Nr. 3. Weiter geht’s!
${LINK}`,
    );
  });

  it("names the Win Condition with the game when the Challenge has one", () => {
    const withCondition = { ...LOSS, condition: "Heat 16 clear", losses: 1 };

    expect(discordLossPost(translatorFor("en"), withCondition)).toBe(
      `💀 Hades (Heat 16 clear) in Kitty vs. the world: Loss #1. Keep going!
${LINK}`,
    );
    expect(discordLossPost(translatorFor("de"), withCondition)).toBe(
      `💀 Hades (Heat 16 clear) in Kitty vs. the world: Niederlage Nr. 1. Weiter geht’s!
${LINK}`,
    );
  });
});

describe("who played, in the post of a Loss (spec #481)", () => {
  it("says no line when nobody plays the Challenge", () => {
    expect(discordLossPost(translatorFor("en"), { ...LOSS, playedBy: [] })).toBe(`💀 Hades in Kitty vs. the world: Loss #3. Keep going!\n${LINK}`);
    expect(discordLossPost(translatorFor("de"), { ...LOSS, playedBy: [] })).toBe(`💀 Hades in Kitty vs. the world: Niederlage Nr. 3. Weiter geht’s!\n${LINK}`);
  });

  it("names one, two and three Players after the Loss's number", () => {
    expect(discordLossPost(translatorFor("en"), {
      ...LOSS,
      playedBy: ["Chris"],
    })).toBe(
      `💀 Hades in Kitty vs. the world: Loss #3. Played by Chris. Keep going!\n${LINK}`,
    );
    expect(discordLossPost(translatorFor("de"), {
      ...LOSS,
      playedBy: ["Chris"],
    })).toBe(
      `💀 Hades in Kitty vs. the world: Niederlage Nr. 3. Gespielt von Chris. Weiter geht’s!\n${LINK}`,
    );
    expect(discordLossPost(translatorFor("en"), {
      ...LOSS,
      playedBy: ["Chris", "Lars"],
    })).toContain("Loss #3. Played by Chris and Lars. Keep going!");
    expect(discordLossPost(translatorFor("de"), {
      ...LOSS,
      playedBy: ["Chris", "Lars"],
    })).toContain("Nr. 3. Gespielt von Chris und Lars. Weiter");
    expect(discordLossPost(translatorFor("en"), {
      ...LOSS,
      playedBy: ["Chris", "Lars", "Steffi"],
    })).toContain("Played by Chris, Lars and Steffi. Keep");
    expect(discordLossPost(translatorFor("de"), {
      ...LOSS,
      playedBy: ["Chris", "Lars", "Steffi"],
    })).toContain("Gespielt von Chris, Lars und Steffi. Weiter");
  });

  it("credits the whole team when the Challenge has All", () => {
    expect(discordLossPost(translatorFor("en"), { ...LOSS, playedBy: "all" })).toContain("Loss #3. Played by everyone. Keep going!");
    expect(discordLossPost(translatorFor("de"), { ...LOSS, playedBy: "all" })).toContain("Nr. 3. Gespielt von allen. Weiter geht’s!");
  });
});

const GIVE_UP = {
  winnie: "Kitty vs. the world",
  won: 3,
  total: 8,
  totalSeconds: 14 * 3600 + 32 * 60 + 7,
  link: LINK,
};

describe("the post of a give up (spec #165, #724)", () => {
  it("names the Winnie, the Won count, the Challenge count and the Total Timer, in both languages, with the Share Link", () => {
    expect(discordGiveUpPost(translatorFor("en"), GIVE_UP)).toBe(
      `🏳️ Kitty vs. the world was given up. 3 / 8 Challenges won, then it was over after 14:32:07. Skill issue? 🫠
${LINK}`,
    );
    expect(discordGiveUpPost(translatorFor("de"), GIVE_UP)).toBe(
      `🏳️ Kitty vs. the world wurde aufgegeben. 3 / 8 Challenges gewonnen, nach 14:32:07 war Schluss. Skill Issue? 🫠
${LINK}`,
    );
  });

  it("says a Total Timer under an hour as the Timers do", () => {
    expect(discordGiveUpPost(translatorFor("en"), { ...GIVE_UP, won: 0, totalSeconds: 125 })).toBe(
      `🏳️ Kitty vs. the world was given up. 0 / 8 Challenges won, then it was over after 02:05. Skill issue? 🫠
${LINK}`,
    );
  });

  it("lets a mention in the Winnie's name ping no one", () => {
    const content = discordGiveUpPost(translatorFor("en"), { ...GIVE_UP, winnie: "@everyone" });

    expect(content.startsWith("🏳️ @everyone was given up.")).toBe(true);
    expect(discordMessage(content).allowed_mentions).toEqual({ parse: [] });
  });
});

describe("mentions", () => {
  it("a name with @everyone or a mention is posted as written, and the message lets it ping no one", () => {
    const content = discordWonPost(translatorFor("en"), {
      ...WON,
      game: "@everyone <@118912345678901234>",
      winnie: "@here run",
    });

    expect(content).toBe(`@everyone <@118912345678901234> won in @here run! Only took 0:52:40. 3 / 8 Challenges won so far.\n${LINK}`);
    expect(discordMessage(content)).toEqual({
      content,
      allowed_mentions: { parse: [] },
    });
  });

  it("holds for the Celebration, a Loss and the test message too", () => {
    const celebration = discordCelebrationPost(translatorFor("de"), { ...CELEBRATION, winnie: "@everyone" });
    const loss = discordLossPost(translatorFor("en"), { ...LOSS, game: "@everyone" });
    const test = discordTestMessage(translatorFor("en"), "@here");

    expect(celebration.startsWith("🎉🏆🎉 @everyone IST FERTIG!")).toBe(true);
    expect(test.endsWith("(@here)")).toBe(true);
    expect(loss.startsWith("💀 @everyone in")).toBe(true);
    expect(discordMessage(celebration).allowed_mentions).toEqual({ parse: [] });
    expect(discordMessage(loss).allowed_mentions).toEqual({ parse: [] });
    expect(discordMessage(test).allowed_mentions).toEqual({ parse: [] });
  });
});

const RESET = {
  game: "Elden Ring",
  condition: "",
  winnie: "Kitty vs. the world",
  run: 4,
  runSeconds: 5_500,
  wonInRun: 1,
  total: 4,
  totalSeconds: 52_327,
  totalRunning: true,
  link: LINK,
};

describe("the Reset post (spec #698)", () => {
  it("says loudly which Run ended, which Challenge took the last Life, the Run's numbers and the Total Timer running on", () => {
    expect(discordResetPost(translatorFor("en"), RESET)).toBe(
      `💥 RUN 4 IS OVER! 💥
Elden Ring took the last Life in Kitty vs. the world. Everything starts over in Run 5.
Run 4 lasted 1:31:40 · Won in Run 4: 1 / 4 · Total Timer 14:32:07, still running.
${LINK}`,
    );
    expect(discordResetPost(translatorFor("de"), RESET)).toBe(
      `💥 RUN 4 IST VORBEI! 💥
Elden Ring hat in Kitty vs. the world das letzte Leben gekostet. In Run 5 geht alles von vorn los.
Run 4 dauerte 1:31:40 · Gewonnen in Run 4: 1 / 4 · Gesamt-Timer 14:32:07, läuft weiter.
${LINK}`,
    );
  });

  it("names the Win Condition with the game, and a paused Total Timer as kept", () => {
    const paused = { ...RESET, condition: "Malenia, no summons", totalRunning: false };

    expect(discordResetPost(translatorFor("en"), paused)).toContain("Elden Ring (Malenia, no summons) took the last Life");
    expect(discordResetPost(translatorFor("en"), paused)).toContain("Total Timer 14:32:07, kept.");
    expect(discordResetPost(translatorFor("de"), paused)).toContain("Elden Ring (Malenia, no summons) hat in");
    expect(discordResetPost(translatorFor("de"), paused)).toContain("Gesamt-Timer 14:32:07, bleibt erhalten.");
  });

  it("says no Played by line with no Players", () => {
    expect(discordResetPost(translatorFor("en"), { ...RESET, playedBy: [] })).toBe(discordResetPost(translatorFor("en"), RESET));
    expect(discordResetPost(translatorFor("en"), RESET)).not.toContain("Played by");
    expect(discordResetPost(translatorFor("de"), RESET)).not.toContain("Gespielt von");
  });

  it("names the Players of the Challenge on a line of its own, as the Loss post does", () => {
    expect(discordResetPost(translatorFor("en"), {
      ...RESET,
      playedBy: ["Chris", "Lars", "Steffi"],
    })).toBe(
      `💥 RUN 4 IS OVER! 💥
Elden Ring took the last Life in Kitty vs. the world. Everything starts over in Run 5.
Played by Chris, Lars and Steffi.
Run 4 lasted 1:31:40 · Won in Run 4: 1 / 4 · Total Timer 14:32:07, still running.
${LINK}`,
    );
    expect(discordResetPost(translatorFor("de"), {
      ...RESET,
      playedBy: ["Chris", "Lars"],
    })).toContain(
      "das letzte Leben gekostet. In Run 5 geht alles von vorn los.\nGespielt von Chris und Lars.\nRun 4 dauerte",
    );
  });

  it("credits the whole team for a Challenge with All", () => {
    expect(discordResetPost(translatorFor("en"), { ...RESET, playedBy: "all" })).toContain("Run 5.\nPlayed by everyone.\nRun 4 lasted");
    expect(discordResetPost(translatorFor("de"), { ...RESET, playedBy: "all" })).toContain("los.\nGespielt von allen.\nRun 4 dauerte");
  });
});
