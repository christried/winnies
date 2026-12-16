import type { InjectionKey } from "vue";

/**
 * How an open of Create Winnie ended (#793): it created the Winnie, or it was cancelled with the name the dialog last
 * held. An open that another open superseded, or that found no dialog to open, is cancelled with no name to hand back.
 */
export type CreateWinnieOutcome = { created: true } | { created: false; name?: string };

/**
 * Opens Create Winnie with a name (#793).
 * @param name what the dialog's field starts with, empty included
 * @returns once the dialog has closed: how it ended
 */
export type OpenCreateWinnie = (name: string) => Promise<CreateWinnieOutcome>;

const OPEN_CREATE_WINNIE_KEY: InjectionKey<OpenCreateWinnie> = Symbol("open-create-winnie");

/**
 * The Workspace hands its one Create Winnie dialog, the header's, to the welcome (spec #791), which opens it with the
 * name in its field and takes the dialog's name back on a cancel.
 * @param open opens the dialog
 */
export function provideOpenCreateWinnie(open: OpenCreateWinnie) {
  provide(OPEN_CREATE_WINNIE_KEY, open);
}

/**
 * What the welcome calls to open Create Winnie.
 * @returns the function that opens the dialog; without a Workspace above it, one that opens nothing and gives the name back
 */
export function useOpenCreateWinnie(): OpenCreateWinnie {
  return inject(OPEN_CREATE_WINNIE_KEY, async name => ({ created: false, name }));
}
