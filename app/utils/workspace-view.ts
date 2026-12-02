import type { NavForm } from "./site-links";
import type { WinniesLoadState } from "~/stores/winnies";

/** What the Workspace's body shows: the 500 of a failed load, the welcome, or the current Winnie. */
export type WorkspaceBody = "failed" | "welcome" | "winnie";

/**
 * The Workspace's body (#399, #402). The welcome is only for an Owner whose Winnies loaded and are none: a failed load
 * is the 500, never "no Winnies" (#185).
 * @param loadState how the Owner's Winnies loaded
 * @param count how many Winnies the Owner has
 * @returns what the body shows
 */
export function workspaceBody(loadState: WinniesLoadState, count: number): WorkspaceBody {
  if (loadState === "failed")
    return "failed";
  return loadState === "loaded" && count === 0
    ? "welcome"
    : "winnie";
}

/**
 * The nav's form on the Workspace (#326): an Owner with no Winnie to pick or share gets no picker, no Share and no
 * Create Winnie, as the welcome creates the first one.
 * @param signedIn whether an Owner is signed in
 * @param loadState how the Owner's Winnies loaded
 * @param count how many Winnies the Owner has
 * @returns `no-winnies` while the welcome shows or nothing loaded, else `owner`; `signed-out` without an Owner
 */
export function workspaceNavForm(signedIn: boolean, loadState: WinniesLoadState, count: number): NavForm {
  if (!signedIn)
    return "signed-out";
  return loadState !== "unloaded" && count === 0
    ? "no-winnies"
    : "owner";
}
