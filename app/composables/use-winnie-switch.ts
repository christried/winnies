/**
 * The Winnie switch (R26, #428): the Workspace's content (every `[data-stag]` element: the summary, the add row, the
 * list's heading or empty state and the rows) goes out in turn while the picked Winnie loads, the content changes once
 * both are done, and the new content comes in in turn with a jelly of the summary. A load still running 200 ms after the
 * exit shows the skeleton meanwhile (the page reads the store's `pending`), as in the prototype (WW 815-825). A failed load brings the old content back. Under Reduce
 * motion the content just changes. A pick made while a switch runs is dropped, as in the handoff's prototype.
 * @returns the function the picker calls with the picked Winnie's id
 */
export function useWinnieSwitch(): (id: string) => Promise<void> {
  const winnieStore = useWinnieStore();
  const m = useWinniesMotion();
  let switching = false;

  const staged = () => [
    ...document.querySelectorAll<HTMLElement>("[data-stag]"),
  ];

  return async (id) => {
    if (switching || id === winnieStore.currentWinnieId)
      return;
    switching = true;

    try {
      await winnieStore.selectWinnie(id, {
        moment: () => m.stagOut(staged()),
      });
    }
    finally {
      switching = false;
      await nextTick();
      m.stagIn(staged());
      m.jelly("resp", document.querySelector<HTMLElement>("[data-hero]"), 0.4);
    }
  };
}
