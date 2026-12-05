import { describe, expect, it, vi } from "vitest";
import { playMyselfPrompt, readyLine } from "./play-myself-prompt";

// The Copy dialog's prompt (#489, #508) as its hold button asks it (#509): the name is checked before a hold may start,
// and only the hold that confirms sends it. The request is the test's own.

function prompt() {
  const copy = vi.fn(async (name: string) => ({ id: "c1", name, challengeCount: 3 }));
  const p = playMyselfPrompt({
    copy,
    now: () => 0,
  });
  p.start("Elden Ring (copy)");
  return { p, copy };
}

describe("the Copy dialog's check before a hold", () => {
  it("lets a hold start on a good name, and sends nothing", () => {
    const { p, copy } = prompt();
    expect(p.check()).toBe(true);
    expect(p.error.value).toBeUndefined();
    expect(copy).not.toHaveBeenCalled();
    expect(p.state.value.step).toBe("form");
  });

  it("stops the hold on an empty name and shows the field's error", () => {
    const { p, copy } = prompt();
    p.input("   ");
    expect(p.check()).toBe(false);
    expect(p.error.value).toBe("Give your copy a name.");
    expect(p.refusals.value).toBe(1);
    expect(copy).not.toHaveBeenCalled();
  });

  it("stops the hold on a name over 30 characters, and the field shakes each time", () => {
    const { p } = prompt();
    p.input("x".repeat(31));
    expect(p.check()).toBe(false);
    expect(p.check()).toBe(false);
    expect(p.error.value).toBe("Keep it to 30 characters. This one has 31.");
    expect(p.refusals.value).toBe(2);
  });

  it("lets a hold start as Try again after a failed request", async () => {
    const { p, copy } = prompt();
    copy.mockRejectedValueOnce(new Error("offline"));
    await p.submit();
    expect(p.state.value.step).toBe("failed");
    expect(p.check()).toBe(true);
  });

  it("lets no hold start while the Copy is being made", async () => {
    const { p, copy } = prompt();
    let finish!: () => void;
    copy.mockImplementationOnce(name => new Promise((resolve) => {
      finish = () => resolve({ id: "c1", name, challengeCount: 3 });
    }));
    const made = p.submit();
    expect(p.check()).toBe(false);
    expect(p.error.value).toBeUndefined();
    finish();
    await made;
  });
});

describe("the Copy's ready line and its announcement (#527)", () => {
  it("says where the Copy is, with its Challenges, and ends at the timers", () => {
    expect(readyLine(8)).toBe("It’s in My Winnies with 8 Challenges in the same order. Every timer is at 0:00.");
    expect(readyLine(1)).toBe("It’s in My Winnies with 1 Challenge in the same order. Every timer is at 0:00.");
  });
});
