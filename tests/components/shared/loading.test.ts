import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import SharedLoading from "../../../app/components/shared/shared-loading.vue";
import SharedReconnectBanner from "../../../app/components/shared/shared-reconnect-banner.vue";
import { reconnectBanner } from "../../../app/utils/reconnect-banner";
import { finish, parkPointer, withClipboard } from "../support/component-checks";
import { i18n } from "../support/i18n";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { runningLoops, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { sharedPage } from "../support/shared-frame";
import { OWNER, SHARE_URL } from "../support/shell-fixtures";
import { step } from "../support/step";
import { holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// The Shared View's Loading (#445), frame 17a (`17a-loading-*.jpg`): the page in the browser without its data after
// 200 ms, as `pages/s/[segment]/index.vue` shows `SharedLoading` between the layout's top and the footer. The header
// with Copy link, the summary's skeleton, "Loading…", six skeleton rows, and the freshness line with a spinner and
// "Fetching the latest.". And Loading while the poll is Reconnecting for the first snapshot, after a first load that
// failed (spec #432 "The poll"; no frame): the banner with no last update over it, and the line reading "Reconnecting…".

/** What the banner's Retry now calls. */
const onRetry = vi.fn();

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Shared/Loading", {
  tags: ["frame:broadcast"],
}, () => {
  it("17a Loading", async () => {
    const canvasElement = await mount(() => sharedPage(() => [
      h(SharedLoading, {
        shareUrl: SHARE_URL,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
      }),
    ]), { motion: MOTION });
    const canvas = within(canvasElement);
    const main = canvas.getByRole("main");

    await step("screen readers hear one busy region, and the rows say nothing", () => {
      const busy = within(main).getByRole("region", {
        name: t("shared.loading.label"),
      });
      expect(busy).toHaveAttribute("aria-busy", "true");
      expect(within(main).queryAllByRole("listitem")).toHaveLength(0);
      expect(main.querySelectorAll("div[aria-hidden=true]")).toHaveLength(6);
      expect(canvasElement.textContent).not.toContain(OWNER.name);
    });

    await step("\"Loading…\" stands over the rows, and the freshness line fetches the latest", () => {
      // The freshness line says it too, as the main area's last part (#672).
      const loading = within(main).getAllByText(t("workspace.skeleton.loading")).find(el => !el.closest("[data-freshness]"))!;
      expect(loading).toBeVisible();
      const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
      expect(line).toHaveAttribute("data-tone", "loading");
      expect(within(line).getByText(t("workspace.skeleton.loading"))).toBeVisible();
      expect(within(line).getByText(t("shared.freshness.loadingDetail"))).toBeVisible();
      // A screen reader hears the summary's busy region, not the line.
      expect(line.closest("[aria-live], [role=status]")).toBeNull();
    });

    await step("the header already has Copy link and the theme control", () => {
      expect(canvas.getByText(t("shared.header.viewOnly"))).toBeVisible();
      expect(canvas.getByRole("button", {
        name: t("settings.name"),
      })).toBeVisible();
      expect(canvas.getByRole("button", {
        name: t("shared.copyLink.copy"),
      })).toBeVisible();
    });

    await step("Copy link copies the Share Link while the page loads", async () => {
      const writeText = vi.fn(async (_text: string) => undefined);
      await withClipboard({ writeText }, async () => {
        await userEvent.click(canvas.getByRole("button", {
          name: t("shared.copyLink.copy"),
        }));
        expect(writeText).toHaveBeenCalledWith(SHARE_URL);
        await canvas.findByRole("button", {
          name: t("changelog.copyLink.copied"),
        });
        await waitFor(() => expect(canvas.getByRole("button", {
          name: t("shared.copyLink.copy"),
        })).toBeVisible(), { timeout: 3000 });
      });
    });

    await step("the blocks shimmer and the spinners turn", () => withMotion("full", async () => {
      await waitFor(async () => expect((await runningLoops(canvasElement)).length).toBeGreaterThan(0));
    }));

    await step("under Reduce motion nothing shimmers or spins", () => withMotion("reduce", async () => {
      await waitFor(async () => expect(await runningLoops(canvasElement)).toHaveLength(0));
    }));

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("loading, Reconnecting", async () => {
    const canvasElement = await mount(() => sharedPage(() => [
      h(SharedLoading, {
        reconnecting: true,
        shareUrl: SHARE_URL,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
      }, {
        banner: () => h(SharedReconnectBanner, {
          look: reconnectBanner(i18n.global.t, "reconnecting", null, 0),
          onRetry,
        }),
      }),
    ]), { motion: MOTION });
    const canvas = within(canvasElement);
    const banner = canvasElement.querySelector<HTMLElement>("[data-reconnect-banner]")!;

    await step("the banner says Reconnecting with no last update, and Retry now asks for a poll", async () => {
      expect(within(banner).getByText(t("shared.connection.reconnecting"))).toBeVisible();
      expect(banner.querySelector("[data-last-update]")).toBeNull();
      onRetry.mockClear();
      await userEvent.click(within(banner).getByRole("button", {
        name: t("shared.connection.retry"),
      }));
      expect(onRetry).toHaveBeenCalledTimes(1);
    });

    await step("the skeleton stays, and the freshness line reads Reconnecting with no last update", () => {
      expect(canvas.getByRole("region", {
        name: t("shared.loading.label"),
      })).toHaveAttribute("aria-busy", "true");
      const line = canvasElement.querySelector<HTMLElement>("[data-freshness]")!;
      expect(line).toHaveAttribute("data-tone", "reconnecting");
      expect(within(line).getByText(t("shared.connection.reconnecting"))).toBeVisible();
      expect(within(line).getByText(t("shared.freshness.loadingDetail"))).toBeVisible();
      expect(canvasElement.textContent).not.toContain("Last update");
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 17a on a phone (17a-phone, #672): the phone summary's blocks, the freshness card with Loading… between the
  // summary and the rows, and each row's blocks on two lines. Nothing scrolls sideways.
  it("17a Loading, phone", async () => {
    const canvasElement = await mount(() => sharedPage(() => [
      h(SharedLoading, {
        shareUrl: SHARE_URL,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
      }),
    ]), { motion: MOTION, viewport: "phone" });
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    const lines = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-freshness]"),
    ].filter(l => l.checkVisibility());
    expect(lines).toHaveLength(1);
    const summary = within(canvasElement).getByRole("region", {
      name: t("shared.loading.label"),
    });
    expect(lines[0]!.getBoundingClientRect().top).toBeGreaterThan(summary.getBoundingClientRect().bottom);
    const firstRow = canvasElement.querySelector<HTMLElement>("main div[aria-hidden=true]")!;
    expect(lines[0]!.getBoundingClientRect().bottom).toBeLessThan(firstRow.getBoundingClientRect().top);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Loading in Minimal (spec #653): no disc for Winniebert on a phone, and each row's first block the state mark's 24px
  // slot, not a Face's disc.
  it("17a-phone Loading, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(() => sharedPage(() => [
      h(SharedLoading, {
        shareUrl: SHARE_URL,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: "en",
      }),
    ]), { globals: MINIMAL_GLOBALS, motion: MOTION, viewport: "phone" });
    expectMinimal(canvasElement);
    // Not rendered at all, not only hidden (spec #653): Minimal draws no Winniebert, nor his disc.
    expect(canvasElement.querySelectorAll("[data-skeleton=winniebert]")).toHaveLength(0);
    const faces = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-skeleton=face]"),
    ];
    expect(faces).toHaveLength(6);
    for (const face of faces)
      expect(face.getBoundingClientRect().width).toBe(24);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });
});
