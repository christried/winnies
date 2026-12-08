import { describe, expect, it } from "vitest";
import { unseenReleases } from "./release-seen";

// Which Releases an Owner hasn't seen (What's new, #631, spec #640): every Release above the version their account
// remembers, newest first; for an account that remembers none (signed up before 1.6.2), only the newest.

/** The Releases as the Changelog has them, in no order. */
const RELEASES = [
  { version: "1.6.0" },
  { version: "1.6.2" },
  { version: "1.5.0" },
  { version: "1.6.1" },
];

/**
 * The versions of the unseen Releases, in the order the dialog shows them.
 * @param seen the version the account remembers
 * @returns the versions
 */
function unseen(seen: string | null) {
  return unseenReleases(seen, RELEASES).map(release => release.version);
}

describe("the Releases an Owner hasn't seen", () => {
  it("are none once they have seen the newest", () => {
    expect(unseen("1.6.2")).toEqual([]);
  });

  it("are the one Release above the version they have seen", () => {
    expect(unseen("1.6.1")).toEqual(["1.6.2"]);
  });

  it("are every Release above the version they have seen, newest first", () => {
    expect(unseen("1.5.0")).toEqual(["1.6.2", "1.6.1", "1.6.0"]);
  });

  it("are only the newest for an account that has never seen one", () => {
    expect(unseen(null)).toEqual(["1.6.2"]);
  });

  it("are none for a version above the newest, as after a rollback", () => {
    expect(unseen("1.7.0")).toEqual([]);
  });

  it("compare versions by number, not by text: 1.10.0 is above 1.9.0", () => {
    expect(unseenReleases("1.9.0", [
      { version: "1.10.0" },
      { version: "1.9.0" },
      { version: "1.2.10" },
    ]).map(release => release.version))
      .toEqual(["1.10.0"]);
  });

  it("are none when there is no Release at all", () => {
    expect(unseenReleases(null, [])).toEqual([]);
  });
});
