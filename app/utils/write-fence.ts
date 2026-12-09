// Which answers of the live Workspace's poll may be shown (#669, spec #165 "Merging a poll's answer"): an answer to a
// poll that was asked before this device's latest write was answered is dropped, and the next poll brings the newer
// state. So a write never flickers back: what the device shows of it is never replaced by a state the server read before
// it took the write. Saving stays "last write wins". No Nuxt and no browser in it.

/** The writes of one device, and the polls that must not show what they read before them. */
export interface WriteFence {
  /**
   * A write goes out.
   * @returns its end, for when it is answered or has failed; called again, it does nothing
   */
  begin: () => () => void;
  /**
   * A poll is asked.
   * @returns its ticket, for `fresh`
   */
  ask: () => number;
  /**
   * Whether a poll's answer may be shown: no write is on its way, and none was answered since the poll was asked.
   * @param ticket what `ask` returned when the poll was asked
   * @returns true when nothing this device wrote can be older in the answer than on the page
   */
  fresh: (ticket: number) => boolean;
}

/**
 * The write fence of one device.
 * @returns its fence, with no write on its way
 */
export function writeFence(): WriteFence {
  let onTheirWay = 0;
  let answered = 0;

  return {
    begin() {
      onTheirWay += 1;
      let ended = false;
      return () => {
        if (ended)
          return;
        ended = true;
        onTheirWay -= 1;
        answered += 1;
      };
    },
    ask: () => answered,
    fresh: ticket => onTheirWay === 0 && answered === ticket,
  };
}
