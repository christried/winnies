import { afterEach, describe, expect, it } from "vitest";
import { useToast } from "./use-toast";

// The toasts are one list for the whole app: each test leaves it empty.
afterEach(() => {
  const { toasts, dismiss } = useToast();
  for (const { id } of [...toasts.value])
    dismiss(id);
});

describe("useToast", () => {
  it("puts the caller's action on the toast, for any kind", () => {
    const { toasts, error, success, info } = useToast();
    const run = () => undefined;

    error("Couldn’t sign you in with Discord.", { label: "Try again", run });
    success("Your Overlay updates live.", { label: "Copy Overlay link", run, replaceWith: "Copied." });
    info("No action here.");

    expect(toasts.value.map(t => [t.kind, t.action?.label, t.action?.replaceWith])).toEqual([
      ["error", "Try again", undefined],
      ["success", "Copy Overlay link", "Copied."],
      ["info", undefined, undefined],
    ]);
    expect(toasts.value[0]!.action!.run).toBe(run);
  });

  // Run it again's toast stays until it is closed or used (#424); every other toast keeps its kind's time.
  it("keeps a sticky toast until it is dismissed, and leaves the others to their kind's time", () => {
    const { toasts, success } = useToast();

    success("Fresh timers, same Challenges.", undefined, { sticky: true });
    success("Shared View link copied.");

    expect(toasts.value.map(t => t.ttl)).toEqual([null, undefined]);
  });
});
