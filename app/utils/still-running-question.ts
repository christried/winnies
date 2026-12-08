// The Workspace's Still running? (#622, spec #603) between the rule and the dialog: the container hands it whether the
// rule asks (`asksStillRunning`, on every tick of the surface clock) and when the dialog has closed, and it opens and
// closes the dialog and answers a person's close. Nothing here pauses anything by itself. Pure, so a unit test drives it.

/** What the question acts on: the dialog, the store's Keep running, and the page's other dialogs. */
export interface StillRunningQuestionDeps {
  /** Opens the dialog. */
  open: () => void;
  /** Closes the dialog, as the tab learns that the question was answered. */
  close: () => void;
  /** Keep running, as the store writes it: the question holds for 30 minutes on every device. */
  keepRunning: () => void;
  /** Whether another dialog is open: the question waits for it, as it would take the focus out of a field being typed in. */
  anotherDialogOpen: () => boolean;
}

/** The question's two moments. */
export interface StillRunningQuestion {
  /**
   * On every tick: the dialog opens once the rule asks and no other dialog is open, and closes as soon as the rule stops
   * asking (answered elsewhere, a Challenge Timer started, the Winnie paused).
   * @param asks whether the rule asks the shown Winnie now
   */
  follow: (asks: boolean) => void;
  /**
   * The dialog has closed. While the rule still asks, a person closed it (Esc, the scrim, the close button): Keep running.
   * @param asks whether the rule asks the shown Winnie now
   */
  closed: (asks: boolean) => void;
}

/**
 * The Still running? question of the shown Winnie.
 * @param deps the dialog, the store's Keep running and the page's other dialogs
 * @returns what the container calls on every tick and when the dialog has closed
 */
export function stillRunningQuestion(deps: StillRunningQuestionDeps): StillRunningQuestion {
  // The dialog was opened for the question that is asked now: a person who closes it is not asked again by the next tick.
  let opened = false;

  return {
    follow(asks) {
      if (!asks) {
        opened = false;
        deps.close();
        return;
      }
      if (opened || deps.anotherDialogOpen())
        return;
      opened = true;
      deps.open();
    },
    closed(asks) {
      if (asks)
        deps.keepRunning();
    },
  };
}
