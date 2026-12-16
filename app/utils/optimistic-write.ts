// The mechanics of an optimistic write (spec #517): the page shows a change the moment it is made, and goes back to what
// it showed when the server refuses it or cannot be reached. The Winnies store binds this to the Workspace's Winnie and
// its toast; a component test binds it to its own data. Explicit imports only, so a node test and a component test run
// it.
//
// Writes that are in flight together stay apart. Each keeps what it touched, and the writes lie on the Winnie in the
// order they were made. When one is answered, all of them are taken off again, the answered one is settled (its change
// and the server's answer stay, or its change is gone), and the others are made anew on top. So a failed write takes
// back its own change only, and a server's row never wipes what another write still shows.

/** What an optimistic write changes: a Winnie's own fields and its Challenges. */
export interface WritableWinnie {
  id: string;
  challenges: { id: string }[];
}

/** One optimistic write. */
export interface OptimisticWrite<W extends WritableWinnie, Answer> {
  /**
   * Makes the change on the Winnie, in place: what the server is expected to do with the request. It runs again when
   * another write is answered first, on the Winnie as that one left it, so it does nothing else.
   */
  apply: (winnie: W) => void;
  /** Sends the change. */
  request: () => Promise<Answer>;
  /** Takes the server's answer, which replaces what `apply` predicted. Not called once another Winnie is shown. */
  commit?: (answer: Answer) => void;
  /** Says that the change was not saved, after it was put back. */
  failed: (error: unknown) => void;
}

type Fields = Record<string, unknown>;

/** What a change touched, as it was before: the fields that differ, and the Challenges that are gone. */
interface Touched {
  winnie: Fields;
  challenges: Map<string, Fields>;
  removed: { index: number; challenge: { id: string } }[];
}

/**
 * The fields of `before` that `after` no longer has the value of.
 * @param before a row before the change
 * @param after the row after it
 * @returns those fields with their values before
 */
function changedFields(before: Fields, after: Fields): Fields {
  return Object.fromEntries(Object.entries(before).filter(([key, value]) => key !== "challenges" && after[key] !== value));
}

/**
 * Compares a Winnie with its copy from before a change.
 * @param before the Winnie's own fields and its Challenges, copied before the change
 * @param before.winnie the Winnie's own fields
 * @param before.challenges a copy of each Challenge, in the list's order
 * @param after the Winnie after the change
 * @returns what the change touched
 */
function touchedBy(before: { winnie: Fields; challenges: { id: string }[] }, after: WritableWinnie): Touched {
  const now = new Map(after.challenges.map(challenge => [challenge.id, challenge]));
  const touched: Touched = {
    winnie: changedFields(before.winnie, after as unknown as Fields),
    challenges: new Map(),
    removed: [],
  };

  before.challenges.forEach((challenge, index) => {
    const current = now.get(challenge.id);
    if (!current) {
      touched.removed.push({ index, challenge });
      return;
    }
    const fields = changedFields(challenge as Fields, current as Fields);
    if (Object.keys(fields).length)
      touched.challenges.set(challenge.id, fields);
  });
  return touched;
}

/**
 * Puts back what a change touched, and nothing else: a change made meanwhile by something that is no write stays.
 * @param winnie the Winnie as it is now
 * @param touched what the change touched, as it was before
 */
function restore(winnie: WritableWinnie, touched: Touched) {
  Object.assign(winnie, touched.winnie);
  for (const challenge of winnie.challenges)
    Object.assign(challenge, touched.challenges.get(challenge.id));
  for (const { index, challenge } of touched.removed) {
    if (!winnie.challenges.some(c => c.id === challenge.id))
      winnie.challenges.splice(index, 0, challenge);
  }
}

/** A write that waits for its answer. */
interface InFlight<W> {
  winnieId: string;
  apply: (winnie: W) => void;
  touched: Touched;
}

/** The optimistic writes on the Winnie that is shown. */
export interface OptimisticWrites<W extends WritableWinnie> {
  /**
   * Writes optimistically: copies the Winnie, applies the change, keeps what it touched, and sends the request. The
   * server's answer goes to `commit`. A rejection puts back the fields the change touched and a Challenge it removed,
   * at its place, then calls `failed`. The write is bound to one Winnie: while another is shown, the request still
   * goes out and a failure is still reported, but nothing is applied, committed or put back.
   * @param winnieId the Winnie the change was made on
   * @param write the change, its request and what follows the answer
   * @returns whether the server took the change
   */
  write: <Answer>(winnieId: string, write: OptimisticWrite<W, Answer>) => Promise<boolean>;
  /**
   * Makes the writes in flight anew on the Winnie that is shown, for the caller that has just replaced it with a
   * loaded one: the load may be from before the server took them.
   */
  relay: () => void;
}

/**
 * The optimistic writes of one surface.
 * @param current the Winnie that is shown, read again at every answer: a load may have replaced the object
 * @returns the write, and the relay for a Winnie loaded while writes are in flight
 */
export function optimisticWrites<W extends WritableWinnie>(current: () => W | null | undefined): OptimisticWrites<W> {
  /** In the order they were made. */
  const inFlight: InFlight<W>[] = [];

  const shown = (winnieId: string) => {
    const now = current();
    return now?.id === winnieId
      ? now
      : null;
  };

  const lay = (winnie: W, write: InFlight<W>) => {
    const before = {
      winnie: { ...winnie } as Fields,
      challenges: winnie.challenges.map(challenge => ({ ...challenge })),
    };
    write.apply(winnie);
    write.touched = touchedBy(before, winnie);
  };

  /**
   * Takes an answered write out from among the others.
   * @param write the write that was answered
   * @param commit takes the server's answer; none when the server did not take the change
   */
  const settle = (write: InFlight<W>, commit?: () => void) => {
    const winnie = shown(write.winnieId);
    const together = inFlight.filter(other => other.winnieId === write.winnieId);
    inFlight.splice(inFlight.indexOf(write), 1);
    if (!winnie)
      return;
    if (commit && together.length === 1) {
      commit();
      return;
    }

    for (const other of [...together].reverse())
      restore(winnie, other.touched);
    if (commit) {
      write.apply(winnie);
      commit();
    }
    for (const other of together) {
      if (other !== write)
        lay(winnie, other);
    }
  };

  return {
    async write(winnieId, write) {
      const winnie = shown(winnieId);
      const made: InFlight<W> | null = winnie && {
        winnieId,
        apply: write.apply,
        touched: {
          winnie: {},
          challenges: new Map(),
          removed: [],
        },
      };
      if (winnie && made) {
        lay(winnie, made);
        inFlight.push(made);
      }

      let answer;
      try {
        answer = await write.request();
      }
      catch (error) {
        if (made)
          settle(made);
        write.failed(error);
        return false;
      }

      if (made)
        settle(made, () => write.commit?.(answer));
      return true;
    },

    relay() {
      const winnie = current();
      for (const write of inFlight) {
        if (winnie && write.winnieId === winnie.id)
          lay(winnie, write);
      }
    },
  };
}
