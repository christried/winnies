# Redesign from zero; drop daisyUI, keep Tailwind

Winnies' entire visual layer is replaced by a new design created in Claude Design (`docs/design_handoff_winnies/`). Behaviour stays fixed; design is treated as greenfield, and nothing from the old look carries over: daisyUI themes, the `main.css` tokens and `type-*` classes, the player colours, the fonts.

daisyUI is removed entirely: the design depends on layered shadows, gradients and lighting per component, and daisyUI's component classes and theme model would mostly have to be overridden. Tailwind v4 (CSS-first `@theme` tokens) stays, unless the final design needs something it blocks.

Rejected: custom daisyUI themes (they cover only colour, radius and border tokens, not shadow, material or motion), and the old and new design side by side (two design systems in one app for no gain at this size).

## Consequences

- Light/dark theme switching (0.9.2, #121) stays as functionality: the design has a light and a dark variant of one look. User-selectable "skins" are deferred, but the token structure must allow them.
- Motion is a first-class part of the design. `prefers-reduced-motion` turns off all animation.
- The design is desktop-only at first. Mobile is a separate, later effort.
