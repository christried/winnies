import type { WhatsNewMoment } from "./whats-new";
import { describe, expect, it } from "vitest";
import { whatsNewDue } from "./whats-new";

// When What's new opens (#631, spec #640): once per page load, on a signed-in Owner's Workspace or Profile, when there is
// a Release they haven't seen, and only while no other dialog is open or due. Still running? goes first.

/** A page load of the Workspace by an Owner with one unseen Release, nothing else open or due. */
const WORKSPACE: WhatsNewMoment = {
  signedIn: true,
  path: "/",
  unseen: 1,
  otherDialogOpen: false,
  otherDialogDue: false,
};

describe("what's new", () => {
  it("is due on the Workspace of a signed-in Owner with an unseen Release", () => {
    expect(whatsNewDue(WORKSPACE)).toBe(true);
  });

  it("is due on the Profile too", () => {
    expect(whatsNewDue({ ...WORKSPACE, path: "/profile" })).toBe(true);
  });

  it("is due for several unseen Releases alike", () => {
    expect(whatsNewDue({ ...WORKSPACE, unseen: 3 })).toBe(true);
  });

  it("is not due with nothing unseen", () => {
    expect(whatsNewDue({ ...WORKSPACE, unseen: 0 })).toBe(false);
  });

  it("is not due signed out, where / is the Landing", () => {
    expect(whatsNewDue({ ...WORKSPACE, signedIn: false })).toBe(false);
    expect(whatsNewDue({ ...WORKSPACE, signedIn: false, path: "/profile" })).toBe(false);
  });

  it.each([
    ["the Landing", "/home"],
    ["the Changelog", "/changelog"],
    ["a Shared View", "/s/kitty-vs-the-world-x7k2qp"],
    ["the Overlay", "/s/kitty-vs-the-world-x7k2qp/overlay"],
    ["the Imprint", "/imprint"],
    ["the Privacy Policy", "/privacy"],
    ["the admin panel", "/admin"],
    ["the admin panel's Owners", "/admin/owners"],
  ])("is never due on %s", (_page, path) => {
    expect(whatsNewDue({ ...WORKSPACE, path })).toBe(false);
  });

  it("waits while another dialog is open", () => {
    expect(whatsNewDue({ ...WORKSPACE, otherDialogOpen: true })).toBe(false);
  });

  it("lets a dialog that is due go first: Still running? on the same page load", () => {
    expect(whatsNewDue({ ...WORKSPACE, otherDialogDue: true })).toBe(false);
  });
});
