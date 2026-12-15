export * from "../../tests/components/support/phone";

/** The story parameters of a phone: the 390 × 844 viewport, also in Storybook's own toolbar. */
export const PHONE = {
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
