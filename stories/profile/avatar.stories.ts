import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { AvatarOwner } from "../../app/utils/avatar";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import ProfileAvatarPicker from "../../app/components/profile/profile-avatar-picker.vue";
import { MAX_AVATAR_FILE_BYTES, MAX_AVATAR_UPLOAD_BYTES } from "../../shared/constants";
import { finish, parkPointer } from "../support/component-checks";
import { pickFile, pictureAddress, pictureFile } from "../support/files";
import { withMotionSurface } from "../support/motion-surface";
import { expectTooltip } from "../support/tooltip";
import { inLanguage, t } from "../support/words";

// The Profile's Avatar picker (#614, spec #602 stories 59 to 66), as its container hands it the session's user: the
// Avatar on its disc, the choice between the sign-in picture, the uploaded picture and the initial, the preview of a
// picked picture, the refusals of a file before it is sent, and the refusal of a sent one. The hand-off has no Profile: it is built from the kit in
// the Workspace's look (`docs/design-deviations.md`). Every name here is made up. No story loads an uploaded picture:
// only its Owner's session can, so the stories of an upload check the address the disc asks for.

const meta = {
  title: "Profile/Avatar",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  args: {
    onSave: fn(),
    onChoose: fn(),
    onRemove: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Spy = ReturnType<typeof fn>;
const spied = (args: unknown) => args as { onSave: Spy; onChoose: Spy; onRemove: Spy };

const HASH = "5f".repeat(32);
const NAME = "kittyspeedruns";

/** The picture the Owner's first sign-in brought, as an address that needs no request. */
const signInPicture = () => pictureAddress("#7bd0a0");

/**
 * The part as the Profile shows it: in the page's `main`, under its heading.
 *
 * @param owner the session's user, or a function that makes them when the story renders
 * @param args the story's spies
 * @param props the picker's other props
 * @returns the page
 */
function page(owner: AvatarOwner | (() => AvatarOwner), args: Record<string, unknown>, props: Record<string, unknown> = {}) {
  const shown = typeof owner === "function"
    ? owner()
    : owner;
  return () => h("main", { style: "box-sizing:border-box;width:100%;max-width:1080px;padding:16px" }, [
    h("h1", { class: "sr-only" }, t("profile.heading")),
    h(ProfileAvatarPicker, {
      owner: shown,
      ...props,
      ...args,
    }),
  ]);
}

/** The info popover's button beside the heading, which holds the file hint. */
function hintOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("button", {
    name: t("common.aboutField", {
      name: t("profile.avatar.heading"),
    }),
  });
}
const discOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-avatar-disc]")!;
function radiosOf(canvasElement: HTMLElement) {
  return within(within(canvasElement).getByRole("radiogroup", {
    name: t("profile.avatar.choice.label"),
  })).getAllByRole("radio");
}
const checkedOf = (canvasElement: HTMLElement) => radiosOf(canvasElement).find(radio => radio.getAttribute("aria-checked") === "true")?.textContent?.trim();

/** The phone floor (#404): 390px wide. */
const PHONE = {
  viewport: {
    options: {
      phone: {
        name: "Phone",
        styles: { width: "390px", height: "844px" },
      },
    },
    defaultViewport: "phone",
  },
};

// An Owner who never chose: the picture their first sign-in brought. Without an upload there are two choices.
export const SignInPicture: Story = {
  render: args => page(() => ({
    name: NAME,
    image: signInPicture(),
    avatar: "sign-in",
    avatarHash: null,
  }), args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("heading", {
      level: 2,
      name: t("profile.avatar.heading"),
    })).toBeVisible();

    const disc = discOf(canvasElement);
    expect(disc).toHaveAccessibleName(t("profile.avatar.current"));
    expect(disc.querySelector("img")?.getAttribute("src")).toMatch(/^data:image\/png/);
    expect(radiosOf(canvasElement).map(radio => radio.textContent?.trim())).toEqual([
      t("profile.avatar.choice.signIn"),
      t("profile.avatar.choice.initial"),
    ]);
    expect(checkedOf(canvasElement)).toBe(t("profile.avatar.choice.signIn"));
    // Nothing to remove, and the hint says what an upload may be.
    expect(canvas.queryByRole("button", {
      name: t("profile.avatar.remove"),
    })).toBeNull();
    // The hint is the info popover beside the heading (#664), not a line under the buttons.
    await expectTooltip(hintOf(canvasElement), t("profile.avatar.hint", { megabytes: 5 }), true);
    expect(canvas.getAllByText(t("profile.avatar.hint", { megabytes: 5 })).filter(line => !line.closest("[data-tooltip]"))).toEqual([]);
    expect(canvas.getByText(inLanguage({
      en: "The picture in your account menu and header. It shows on no public page (yet).",
      de: "Das Bild in deinem Kontomenü und in der Kopfzeile. Auf keiner öffentlichen Seite ist es zu sehen (noch).",
    }))).toBeVisible();

    // Choosing reports the choice; the container saves it.
    await userEvent.click(canvas.getByRole("radio", {
      name: t("profile.avatar.choice.initial"),
    }));
    expect(spied(args).onChoose).toHaveBeenLastCalledWith("initial");

    await parkPointer();
    await finish(canvasElement);
  },
};

// No picture: the Owner's initial on the disc, as the nav draws it.
export const Initial: Story = {
  render: args => page(() => ({
    name: NAME,
    image: signInPicture(),
    avatar: "initial",
    avatarHash: null,
  }), args),
  async play({ canvasElement }) {
    const disc = discOf(canvasElement);
    expect(disc.querySelector("img")).toBeNull();
    expect(disc).toHaveTextContent("K");
    expect(checkedOf(canvasElement)).toBe(t("profile.avatar.choice.initial"));
    await parkPointer();
    await finish(canvasElement);
  },
};

// An Owner with an upload: three choices, the upload at the address that carries its hash, and Remove picture.
export const Uploaded: Story = {
  render: args => page(() => ({
    name: NAME,
    image: signInPicture(),
    avatar: "upload",
    avatarHash: HASH,
  }), args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    expect(discOf(canvasElement).querySelector("img")).toHaveAttribute("src", `/api/user/avatar/${HASH}`);
    expect(radiosOf(canvasElement).map(radio => radio.textContent?.trim())).toEqual([
      t("profile.avatar.choice.signIn"),
      t("profile.avatar.choice.upload"),
      t("profile.avatar.choice.initial"),
    ]);
    expect(checkedOf(canvasElement)).toBe(t("profile.avatar.choice.upload"));

    await userEvent.click(canvas.getByRole("radio", {
      name: t("profile.avatar.choice.signIn"),
    }));
    expect(spied(args).onChoose).toHaveBeenLastCalledWith("sign-in");

    await userEvent.click(canvas.getByRole("button", {
      name: t("profile.avatar.remove"),
    }));
    expect(spied(args).onRemove).toHaveBeenCalledOnce();

    await parkPointer();
    await finish(canvasElement);
  },
};

// An upload stays when the Owner chooses the sign-in picture instead: it is still a choice, and still removable.
export const UploadedButSignInPicture: Story = {
  render: args => page(() => ({
    name: NAME,
    image: signInPicture(),
    avatar: "sign-in",
    avatarHash: HASH,
  }), args),
  async play({ canvasElement }) {
    expect(discOf(canvasElement).querySelector("img")?.getAttribute("src")).toMatch(/^data:image\/png/);
    expect(radiosOf(canvasElement)).toHaveLength(3);
    expect(checkedOf(canvasElement)).toBe(t("profile.avatar.choice.signIn"));
    expect(within(canvasElement).getByRole("button", {
      name: t("profile.avatar.remove"),
    })).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  },
};

// A picked picture: the round preview of its centred square, shrunk to 512 px, with Save picture and Cancel.
export const Preview: Story = {
  render: args => page(() => ({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }), args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    // A wide picture, far bigger than what is sent.
    pickFile(canvasElement, await pictureFile("image/png", 1600, 800));

    const disc = discOf(canvasElement);
    await waitFor(() => expect(disc).toHaveAttribute("data-preview"));
    expect(disc).toHaveAccessibleName(t("profile.avatar.preview"));
    const preview = disc.querySelector("img")!;
    await waitFor(() => expect(preview.naturalWidth).toBe(512));
    expect(preview.naturalHeight).toBe(512);
    // Round: the disc cuts the square.
    expect(getComputedStyle(disc).borderRadius).not.toBe("0px");
    expect(disc.getBoundingClientRect().width).toBe(disc.getBoundingClientRect().height);

    // The choice waits until the picture is saved or dropped.
    expect(canvas.queryByRole("radiogroup")).toBeNull();
    expect(spied(args).onSave).not.toHaveBeenCalled();

    // Save picture reports what the preview shows, small enough for the server.
    await userEvent.click(canvas.getByRole("button", {
      name: t("profile.avatar.save"),
    }));
    expect(spied(args).onSave).toHaveBeenCalledOnce();
    const sent = spied(args).onSave.mock.calls[0]![0] as Blob;
    expect(sent.type).toMatch(/^image\//);
    expect(sent.size).toBeLessThanOrEqual(MAX_AVATAR_UPLOAD_BYTES);

    await parkPointer();
    await finish(canvasElement);
  },
};

// Cancel drops the preview: the Avatar in force is back, and nothing was sent.
export const PreviewCancelled: Story = {
  render: args => page(() => ({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }), args),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    pickFile(canvasElement, await pictureFile("image/jpeg", 300, 600));
    const disc = discOf(canvasElement);
    await waitFor(() => expect(disc).toHaveAttribute("data-preview"));

    await userEvent.click(canvas.getByRole("button", {
      name: t("profile.avatar.cancel"),
    }));

    expect(disc).not.toHaveAttribute("data-preview");
    expect(disc).toHaveTextContent("K");
    expect(canvas.getByRole("radiogroup")).toBeVisible();
    expect(spied(args).onSave).not.toHaveBeenCalled();

    await parkPointer();
    await finish(canvasElement);
  },
};

// While the picture is being saved: Save picture is busy and says so, and Cancel is off.
export const Saving: Story = {
  render: args => page(() => ({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }), args, { busy: true }),
  async play({ args, canvasElement }) {
    const canvas = within(canvasElement);
    pickFile(canvasElement, await pictureFile("image/webp", 400, 400));
    await waitFor(() => expect(discOf(canvasElement)).toHaveAttribute("data-preview"));

    const save = canvas.getByRole("button", {
      name: t("profile.avatar.saving"),
    });
    await userEvent.click(save);
    expect(spied(args).onSave).not.toHaveBeenCalled();
    expect(canvas.getByRole("button", {
      name: t("profile.avatar.cancel"),
    })).toBeDisabled();

    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * Expects the picker to refuse a picked file with a sentence, and to preview and send nothing.
 *
 * @param canvasElement the story's canvas
 * @param args the story's spies
 * @param file the picked file
 * @param sentence what the refusal says
 */
async function expectRefused(canvasElement: HTMLElement, args: unknown, file: File, sentence: string) {
  const canvas = within(canvasElement);
  pickFile(canvasElement, file);

  await waitFor(() => expect(canvas.getByRole("alert")).toHaveTextContent(sentence));
  expect(discOf(canvasElement)).not.toHaveAttribute("data-preview");
  expect(canvas.queryByRole("button", {
    name: t("profile.avatar.save"),
  })).toBeNull();
  expect(spied(args).onSave).not.toHaveBeenCalled();
  // The Owner can pick another file right away.
  expect(canvas.getByRole("button", {
    name: t("profile.avatar.upload"),
  })).toBeEnabled();

  await parkPointer();
  await finish(canvasElement);
}

// A file of another type is refused before anything is sent, and the message says which types go.
export const RefusedType: Story = {
  render: args => page({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }, args),
  play: ({ args, canvasElement }) => expectRefused(
    canvasElement,
    args,
    new File(["%PDF-1.7"], "run.pdf", { type: "application/pdf" }),
    t("profile.avatar.refusal.wrongType"),
  ),
};

// A picture over 5 MB is refused before anything is sent.
export const RefusedSize: Story = {
  render: args => page({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }, args),
  play: ({ args, canvasElement }) => expectRefused(
    canvasElement,
    args,
    new File([
      new Uint8Array(MAX_AVATAR_FILE_BYTES + 1),
    ], "huge.png", { type: "image/png" }),
    t("profile.avatar.refusal.tooBig", { megabytes: 5 }),
  ),
};

// A file that says it is a picture and is none: the browser cannot read it, and the picker says so.
export const RefusedUnreadable: Story = {
  render: args => page({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }, args),
  play: ({ args, canvasElement }) => expectRefused(
    canvasElement,
    args,
    new File(["not a picture"], "broken.png", { type: "image/png" }),
    t("profile.avatar.refusal.unreadable"),
  ),
};

// A refusal goes when the next picked file is taken.
export const RefusedThenTaken: Story = {
  render: args => page({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }, args),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    pickFile(canvasElement, new File(["x"], "notes.txt", { type: "text/plain" }));
    await waitFor(() => expect(canvas.getByRole("alert")).toBeVisible());

    pickFile(canvasElement, await pictureFile("image/png", 200, 200));

    await waitFor(() => expect(discOf(canvasElement)).toHaveAttribute("data-preview"));
    expect(canvas.queryByRole("alert")).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  },
};

// The fourth upload in 24 hours (#636): the server refused Save picture, and the picker says why under the preview it
// kept. Picking another file takes the refusal away.
export const RefusedByQuota: Story = {
  render: args => page({
    name: NAME,
    image: null,
    avatar: "sign-in",
    avatarHash: null,
  }, args, {
    error: t("errors.avatarQuota", { limit: 3 }),
  }),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    expect(canvas.getByRole("alert")).toHaveTextContent(t("errors.avatarQuota", { limit: 3 }));
    expect(hintOf(canvasElement)).toHaveAccessibleDescription(t("profile.avatar.hint", { megabytes: 5 }));
    await parkPointer();
    await finish(canvasElement);

    pickFile(canvasElement, await pictureFile("image/png", 200, 200));
    await waitFor(() => expect(discOf(canvasElement)).toHaveAttribute("data-preview"));
    expect(canvas.queryByRole("alert")).toBeNull();
  },
};

// On a phone the disc sits above the controls, and nothing scrolls sideways.
export const Phone: Story = {
  parameters: PHONE,
  render: args => page(() => ({
    name: NAME,
    image: signInPicture(),
    avatar: "upload",
    avatarHash: HASH,
  }), args),
  async play({ canvasElement }) {
    await document.fonts.ready;
    expect(document.documentElement.clientWidth).toBe(390);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    const part = canvasElement.querySelector<HTMLElement>("[data-profile-part]")!.getBoundingClientRect();
    for (const control of within(canvasElement).getAllByRole("button")) {
      const box = control.getBoundingClientRect();
      expect(box.left, `${control.textContent} starts inside`).toBeGreaterThanOrEqual(part.left);
      expect(box.right, `${control.textContent} ends inside`).toBeLessThanOrEqual(part.right);
    }
    await parkPointer();
    await finish(canvasElement);
  },
};
