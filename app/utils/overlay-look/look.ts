/** What one group of the Overlay settings does to the card's frame (`overlay-look/index.ts`). */
export interface OverlayLook {
  /** `data-*` attributes, which `app/assets/css/overlay-look.css` reads */
  attrs: Record<string, string>;
  /** CSS custom properties, such as `--ov-card` */
  vars: Record<string, string>;
}
