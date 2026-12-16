import { describe, expect, it } from "vitest";
import { step } from "./step";

// A story's play function named its parts with `step`; a component test keeps the names, so a failure says which part failed.
describe("step", () => {
  it("runs its part and waits for it", async () => {
    const done: string[] = [];
    await step("the header", async () => {
      await Promise.resolve();
      done.push("the header");
    });
    expect(done).toEqual(["the header"]);
  });

  it("names itself in a failure inside it", async () => {
    await expect(step("the footer", () => {
      expect(1).toBe(2);
    })).rejects.toThrow(/^the footer: expected 1 to be 2/);
  });

  it("names every step a failure is inside, the outer first", async () => {
    await expect(step("the rail", () => step("its links", () => {
      throw new Error("no link");
    }))).rejects.toThrow("the rail: its links: no link");
  });
});
