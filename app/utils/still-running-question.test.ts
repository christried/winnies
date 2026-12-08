import { describe, expect, it } from "vitest";
import { stillRunningQuestion } from "./still-running-question";

// The Workspace's Still running? (#622, spec #603): when its dialog opens and closes as the rule (`asksStillRunning`)
// follows the shown Winnie on every tick, and what a person's close of it answers. The rule's edges are its own test's;
// the answers' requests are the store's.

/**
 * The question over a fake dialog and store.
 * @returns the question, what it did in order, and a switch for another open dialog
 */
function rig() {
  const did: string[] = [];
  let dialogElsewhere = false;
  const question = stillRunningQuestion({
    open: () => did.push("open"),
    close: () => did.push("close"),
    keepRunning: () => did.push("keep running"),
    anotherDialogOpen: () => dialogElsewhere,
  });
  return {
    question,
    did,
    otherDialog: (open: boolean) => {
      dialogElsewhere = open;
    },
  };
}

describe("the Still running? dialog", () => {
  it("opens once the rule asks, and once only while it keeps asking", () => {
    const r = rig();
    r.question.follow(false);
    expect(r.did.filter(d => d === "open")).toEqual([]);

    r.question.follow(true);
    r.question.follow(true);
    r.question.follow(true);
    expect(r.did.filter(d => d === "open")).toEqual(["open"]);
  });

  it("waits while another dialog is open, and opens once it has closed", () => {
    const r = rig();
    r.otherDialog(true);
    r.question.follow(true);
    expect(r.did).not.toContain("open");

    r.otherDialog(false);
    r.question.follow(true);
    expect(r.did.filter(d => d === "open")).toEqual(["open"]);
  });

  it("closes by itself once the tab learns it was answered elsewhere, a Challenge Timer started or the Winnie was paused", () => {
    const r = rig();
    r.question.follow(true);
    r.question.follow(false);
    expect(r.did.at(-1)).toBe("close");
    // Its close is no answer of the person's
    r.question.closed(false);
    expect(r.did).not.toContain("keep running");
  });

  it("takes a person's close (Esc, the scrim, the close button) as Keep running, and does not open again on the next tick", () => {
    const r = rig();
    r.question.follow(true);
    r.question.closed(true);
    expect(r.did).toEqual(["open", "keep running"]);

    // Until the hold reaches the tab, the rule still asks: the dialog stays closed.
    r.question.follow(true);
    expect(r.did.filter(d => d === "open")).toEqual(["open"]);
  });

  it("asks again once the hold is over", () => {
    const r = rig();
    r.question.follow(true);
    r.question.closed(true);
    // The hold: 30 minutes in which the rule does not ask
    r.question.follow(false);
    r.question.follow(true);
    expect(r.did.filter(d => d === "open")).toEqual(["open", "open"]);
  });

  it("takes a Pause or a Keep running as no close of the person's: the answer is the button's", () => {
    const r = rig();
    r.question.follow(true);
    // The answer's prediction stops the rule from asking before the dialog has closed
    r.question.follow(false);
    r.question.closed(false);
    expect(r.did).toEqual(["open", "close"]);
  });
});
