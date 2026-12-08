import { describe, expect, it } from "vitest";
import { arrivalScroll } from "./section-arrival";

const MOTION = { saved: false, reduced: false };

describe("arrivalScroll: another page's section (#639)", () => {
  it("starts at the top and glides to the section", () => {
    expect(arrivalScroll({ path: "/", hash: "#how-it-works" }, { path: "/changelog", hash: "" }, MOTION))
      .toEqual({ to: "section", fromTop: true, behavior: "smooth" });
  });

  it("jumps straight to the section under Reduce motion", () => {
    expect(arrivalScroll({ path: "/", hash: "#how-it-works" }, { path: "/changelog", hash: "" }, { ...MOTION, reduced: true }))
      .toEqual({ to: "section", fromTop: false, behavior: "instant" });
  });
});

describe("arrivalScroll: a section of the same page", () => {
  it("glides there from where the page is, as a press on the Changelog's rail or Back between releases", () => {
    expect(arrivalScroll({ path: "/changelog", hash: "#1.6.0" }, { path: "/changelog", hash: "#1.5.0" }, MOTION))
      .toEqual({ to: "section", fromTop: false, behavior: "smooth" });
  });

  it("jumps there under Reduce motion", () => {
    expect(arrivalScroll({ path: "/changelog", hash: "#1.6.0" }, { path: "/changelog/", hash: "" }, { ...MOTION, reduced: true }))
      .toEqual({ to: "section", fromTop: false, behavior: "instant" });
  });

  it("goes back to the top for the bare address, or to the saved place on Back", () => {
    expect(arrivalScroll({ path: "/", hash: "" }, { path: "/", hash: "#get-started" }, MOTION)).toEqual({ to: "top" });
    expect(arrivalScroll({ path: "/", hash: "" }, { path: "/", hash: "#get-started" }, { ...MOTION, saved: true }))
      .toEqual({ to: "saved" });
  });

  it("stays where it is when neither has a section", () => {
    expect(arrivalScroll({ path: "/profile", hash: "" }, { path: "/profile", hash: "" }, MOTION)).toEqual({ to: "stay" });
  });
});

describe("arrivalScroll: another page without a section", () => {
  it("starts at the top", () => {
    expect(arrivalScroll({ path: "/changelog", hash: "" }, { path: "/", hash: "#example-run" }, MOTION)).toEqual({ to: "top" });
  });

  it("keeps the place the reader left on Back and Forward, a section or not", () => {
    expect(arrivalScroll({ path: "/changelog", hash: "" }, { path: "/", hash: "" }, { ...MOTION, saved: true }))
      .toEqual({ to: "saved" });
    expect(arrivalScroll({ path: "/changelog", hash: "#1.6.0" }, { path: "/", hash: "" }, { ...MOTION, saved: true }))
      .toEqual({ to: "saved" });
  });
});

describe("arrivalScroll: the page load", () => {
  it("starts at the top without a section", () => {
    expect(arrivalScroll({ path: "/", hash: "" }, null, MOTION)).toEqual({ to: "top" });
  });

  it("stays on the section the browser jumped to where the address kept it (Reduce motion)", () => {
    expect(arrivalScroll({ path: "/", hash: "#get-started" }, null, { ...MOTION, reduced: true }))
      .toEqual({ to: "section", fromTop: false, behavior: "instant" });
  });
});
