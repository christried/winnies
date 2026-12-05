// The mechanics of an optimistic write (spec #517): the page shows a change the moment it is made, and goes back to what
// it showed when the server refuses it or cannot be reached. The Winnies store binds this to the Workspace's Winnie and
// its toast (`optimistic`); a story binds it to its own data. Explicit imports only, so a node test and a story run it.

/** What an optimistic write changes: a Winnie's own fields and its Challenges. */
export interface WritableWinnie {
  id: string;
  challenges: { id: string }[];
}

/** One optimistic write. */
export interface OptimisticWrite<W extends WritableWinnie, Answer> {
  /** Makes the change on the Winnie, in place: what the server is expected to do with the request. */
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
 * Puts back what a change touched, and nothing else: another change made meanwhile stays.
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

/**
 * Writes optimistically: copies the Winnie, applies the change, keeps what it touched, and sends the request. The
 * server's answer goes to `commit`. A rejection puts back the fields the change touched and a Challenge it removed, at
 * its place, then calls `failed`. A Winnie the Owner switched away from meanwhile is neither committed to nor restored.
 * @param current the Winnie that is shown, read again when the answer arrives: a reload may have replaced the object
 * @param write the change, its request and what follows the answer
 * @returns whether the server took the change; false too when no Winnie is shown and nothing was sent
 */
export async function optimisticWrite<W extends WritableWinnie, Answer>(
  current: () => W | null | undefined,
  write: OptimisticWrite<W, Answer>,
): Promise<boolean> {
  const winnie = current();
  if (!winnie)
    return false;

  const before = {
    winnie: { ...winnie } as Fields,
    challenges: winnie.challenges.map(challenge => ({ ...challenge })),
  };
  write.apply(winnie);
  const touched = touchedBy(before, winnie);
  const shown = () => {
    const now = current();
    return now?.id === winnie.id
      ? now
      : null;
  };

  let answer: Answer;
  try {
    answer = await write.request();
  }
  catch (error) {
    const now = shown();
    if (now)
      restore(now, touched);
    write.failed(error);
    return false;
  }

  if (shown())
    write.commit?.(answer);
  return true;
}
