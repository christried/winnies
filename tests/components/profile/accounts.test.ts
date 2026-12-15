import type { Mock } from "vitest";
import type { AccountRefusal, LinkedAccount } from "../../../app/utils/linked-accounts";
import type { SignInProvider } from "../../../shared/utils/sign-in-provider";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h, ref } from "vue";
import ProfileAccounts from "../../../app/components/profile/profile-accounts.vue";
import { linkedAccounts } from "../../../app/utils/linked-accounts";
import { finish, freezeSpinners, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { expectRowsInside } from "../support/profile-part";
import { inLanguage, t } from "../support/words";

// The Profile's linked accounts (#615, spec #602 stories 68 to 72), as its container hands them what Better Auth's
// list answered: Discord and Twitch, each with "Linked since {date}" or Link, Unlink only with both linked, and a
// refusal under its provider. The hand-off draws the Profile only on a phone (21a-phone to 21c-phone, #675); on the desktop it is built from the kit in the Workspace's look
// (`docs/design-deviations.md`). Every account here is made up.

const DISCORD = { id: "00000000-0000-4000-8000-000000000001", providerId: "discord", createdAt: "2025-03-14T12:00:00.000Z" };

const TWITCH = { id: "00000000-0000-4000-8000-000000000002", providerId: "twitch", createdAt: "2025-12-05T12:00:00.000Z" };

interface Spies { onLink: Mock; onUnlink: Mock }

/**
 * The part as the Profile shows it: in the page's `main`, under its heading.
 *
 * @param props what the container hands the part
 * @param props.accounts Discord and Twitch as the Profile lists them
 * @param props.linking the provider a link is leaving for
 * @param props.unlinking the provider whose unlink is under way
 * @param props.refusal a link or an unlink that did not happen
 * @param args the test's spies
 * @returns the page
 */
function page(
  props: { accounts: LinkedAccount[]; linking?: SignInProvider; unlinking?: SignInProvider; refusal?: AccountRefusal },
  args: Record<string, unknown>,
) {
  return h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
    h("h1", { class: "sr-only" }, t("profile.heading")),
    h(ProfileAccounts, {
      ...props,
      ...args,
    }),
  ]);
}

function rowOf(canvasElement: HTMLElement, provider: SignInProvider) {
  return canvasElement.querySelector<HTMLElement>(`[data-account="${provider}"]`)!;
}

/** The motion surface's parameters for every test here. */
const MOTION = {};

/** What every test passes its part, with fresh spies each time. */
function metaArgs() {
  return {
    onLink: vi.fn(),
    onUnlink: vi.fn(),
  };
}

describe("Profile/Accounts", {
  tags: ["frame:workspace", "look:minimal"],
}, () => {
  it("one linked", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => page({
      accounts: linkedAccounts([DISCORD]),
    }, args), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.accounts.heading"),
    })).toBeVisible();

    // Discord first, then Twitch, each under its name.
    expect(canvas.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent?.trim())).toEqual(["Discord", "Twitch"]);
    const discord = rowOf(canvasElement, "discord");
    const twitch = rowOf(canvasElement, "twitch");
    expect(discord.querySelector("[data-account-state]")).toHaveTextContent(inLanguage({
      en: "Linked since 14/03/25",
      de: "Verknüpft seit 14.03.25",
    }));
    expect(twitch.querySelector("[data-account-state]")).toHaveTextContent(t("profile.accounts.notLinked"));

    // With one linked there is no Unlink anywhere, and a line says why.
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    })).toBeNull();
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.twitch.unlink"),
    })).toBeNull();
    expect(canvas.getByText(t("profile.accounts.keepOne"))).toBeVisible();

    // The other one offers Link, named with its provider, which holds the word it shows.
    expect(within(discord).queryByRole("button")).toBeNull();
    const link = within(twitch).getByRole("button", {
      name: t("profile.accounts.twitch.link"),
    });
    expect(link).toHaveTextContent(t("profile.accounts.link"));
    await userEvent.click(link);
    expect((args as unknown as Spies).onLink).toHaveBeenCalledOnce();
    expect((args as unknown as Spies).onLink).toHaveBeenCalledWith("twitch");

    await parkPointer();
    await finish(canvasElement);
  });

  it("both linked", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => page({
      accounts: linkedAccounts([DISCORD, TWITCH]),
    }, args), { motion: MOTION });
    const canvas = within(canvasElement);
    expect(rowOf(canvasElement, "twitch").querySelector("[data-account-state]")).toHaveTextContent(inLanguage({
      en: "Linked since 05/12/25",
      de: "Verknüpft seit 05.12.25",
    }));

    // With both linked each has Unlink, and nothing offers Link.
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.discord.link"),
    })).toBeNull();
    expect(canvas.queryByRole("button", {
      name: t("profile.accounts.twitch.link"),
    })).toBeNull();
    expect(canvas.queryByText(t("profile.accounts.keepOne"))).toBeNull();
    const unlinkDiscord = canvas.getByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    });
    const unlinkTwitch = canvas.getByRole("button", {
      name: t("profile.accounts.twitch.unlink"),
    });
    expect(unlinkDiscord).toHaveTextContent(t("profile.accounts.unlink"));

    await userEvent.click(unlinkTwitch);
    expect((args as unknown as Spies).onUnlink).toHaveBeenCalledOnce();
    expect((args as unknown as Spies).onUnlink).toHaveBeenCalledWith("twitch");

    await parkPointer();
    await finish(canvasElement);
  });

  /** Twitch belongs to another Owner: the link came back refused, and nothing was linked. */
  it("refused", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => page({
      accounts: linkedAccounts([DISCORD]),
      refusal: { provider: "twitch", reason: "other-owner" },
    }, args), { motion: MOTION });
    const canvas = within(canvasElement);
    const twitch = rowOf(canvasElement, "twitch");

    // The message says so, under the provider it is about, and Twitch still offers Link.
    const message = within(twitch).getByRole("alert");
    expect(message).toHaveTextContent(t("profile.accounts.twitch.otherOwner"));
    expect(within(rowOf(canvasElement, "discord")).queryByRole("alert")).toBeNull();
    expect(twitch.querySelector("[data-account-state]")).toHaveTextContent(t("profile.accounts.notLinked"));
    expect(canvas.getByRole("button", {
      name: t("profile.accounts.twitch.link"),
    })).toBeEnabled();

    await expectRowsInside(canvasElement, "[data-account]", row => row.dataset.account);
    await parkPointer();
    await finish(canvasElement);
  });

  /** The server refused an unlink for no reason the Profile names. */
  it("unlink refused", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => page({
      accounts: linkedAccounts([DISCORD, TWITCH]),
      refusal: { provider: "discord", reason: "unlink-failed" },
    }, args), { motion: MOTION });
    const discord = rowOf(canvasElement, "discord");
    expect(within(discord).getByRole("alert")).toHaveTextContent(t("profile.accounts.discord.unlinkFailed"));
    expect(within(discord).getByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    })).toBeEnabled();

    await parkPointer();
    await finish(canvasElement);
  });

  /** Link was pressed: the browser is on its way to Twitch. */
  it("linking", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => page({
      accounts: linkedAccounts([DISCORD]),
      linking: "twitch",
    }, args), { motion: MOTION });
    freezeSpinners(canvasElement);
    const button = within(rowOf(canvasElement, "twitch")).getByRole("button", {
      name: t("account.redirectingToTwitch"),
    });

    // A second press starts no second link.
    await userEvent.click(button);
    expect((args as unknown as Spies).onLink).not.toHaveBeenCalled();

    await parkPointer();
    await finish(canvasElement);
  });

  /** Unlink took the Twitch account away: both Unlink buttons go, and the focus the pressed one held is the heading's. */
  it("unlinked", async () => {
    const args = {
      ...metaArgs(),
    };
    const accounts = ref(linkedAccounts([DISCORD, TWITCH]));
    const canvasElement = await mount(() => page({ accounts: accounts.value }, {
      ...args,
      onUnlink: () => {
        accounts.value = linkedAccounts([DISCORD]);
      },
    }), { motion: MOTION });
    const canvas = within(canvasElement);
    const unlink = canvas.getByRole("button", {
      name: t("profile.accounts.twitch.unlink"),
    });
    unlink.focus();
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(canvas.queryByRole("button", {
      name: t("profile.accounts.discord.unlink"),
    })).toBeNull());
    expect(canvas.getByRole("button", {
      name: t("profile.accounts.twitch.link"),
    })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.accounts.heading"),
    })).toHaveFocus());

    await parkPointer();
    await finish(canvasElement);
  });

  it("refused phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => page({
      accounts: linkedAccounts([DISCORD]),
      refusal: { provider: "twitch", reason: "other-owner" },
    }, args), { motion: MOTION, viewport: "phone" });
    expect(document.documentElement.clientWidth).toBe(390);
    await expectRowsInside(canvasElement, "[data-account]", row => row.dataset.account);
    await parkPointer();
    await finish(canvasElement);
  });

  // On a phone (#675, `phone-part2.md` "Linked account row") the mark (40px), the name and Unlink share one line, and
  // "Linked since …" has its own line under the name, so it never wraps beside the button.
  it("both linked phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(() => page({
      accounts: linkedAccounts([DISCORD, TWITCH]),
    }, args), { motion: MOTION, viewport: "phone" });
    expect(document.documentElement.clientWidth).toBe(390);
    await expectRowsInside(canvasElement, "[data-account]", row => row.dataset.account);
    // The part's heading takes the phone's 24px (frame 21a-phone).
    expect(getComputedStyle(within(canvasElement).getByRole("heading", { level: 2 })).fontSize).toBe("24px");
    for (const row of canvasElement.querySelectorAll<HTMLElement>("[data-account]")) {
      const mark = row.querySelector<HTMLElement>("[data-account-mark]")!.getBoundingClientRect();
      const name = within(row).getByRole("heading", { level: 3 }).getBoundingClientRect();
      const unlink = row.querySelector<HTMLElement>("[data-account-unlink]")!.getBoundingClientRect();
      const since = row.querySelector<HTMLElement>("[data-account-state]")!;
      const sinceBox = since.getBoundingClientRect();
      expect(mark.width).toBe(40);
      const middle = (box: DOMRect) => box.top + box.height / 2;
      expect(Math.abs(middle(name) - middle(unlink)), `${row.dataset.account}: the name beside Unlink`).toBeLessThan(4);
      expect(Math.abs(middle(mark) - middle(unlink))).toBeLessThan(4);
      expect(sinceBox.top, "the date under the line").toBeGreaterThanOrEqual(Math.max(name.bottom, mark.bottom) - 1);
      expect(Math.abs(sinceBox.left - name.left), "the date under the name").toBeLessThan(2);
      // One line: the date never wraps.
      expect(sinceBox.height).toBeLessThan(2 * Number.parseFloat(getComputedStyle(since).fontSize));
    }
    await parkPointer();
    await finish(canvasElement);
  });
});
