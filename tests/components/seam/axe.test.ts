import { describe, expect, it } from "vitest";
import { h } from "vue";
import { mount } from "../support/mount";
import { seamPart } from "../support/seam-part";

// `mount` runs axe on the page when the test has passed, with what the test changes of the check (`a11y`). A test that
// mounts more than one part gives the change with the part it is for, and axe honours it whichever mount that is.
const Plain = seamPart(() => h("p", "A part"));
const UnnamedPicture = seamPart(() => h("img", { "data-testid": "picture", "src": "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }));

describe("axe's check of a test's parts", () => {
  it("honours what a later mount changes of the check", async () => {
    await mount(Plain);
    const canvas = await mount(UnnamedPicture, {
      a11y: {
        config: {
          rules: [
            { id: "image-alt", enabled: false },
          ],
        },
      },
    });
    expect(canvas.querySelector("[data-testid=picture]")).not.toBeNull();
  });
});
