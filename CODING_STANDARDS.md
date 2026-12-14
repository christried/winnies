# Coding standards

Rules for the code in Winnies, on top of `GLOSSARY.md` and the ADRs. Rules a tool can check live in `eslint.config.mjs`, the tests and the hooks; this file holds the judgement calls.

## Behaviour

- Behaviour stays as it is unless a ticket says otherwise (ADR-0001). The redesign replaces the visual layer only.
- A Safety net test that goes red without such a ticket is a regression: fix the code, not the test. A ticket that changes pinned behaviour on purpose updates its test in the same PR and names the change.
- A flaky test is fixed or deleted, never retried until green, so a red check always means something.

## Tests

- A test asserts what an Owner, a Viewer or the API can observe, never internals. It may swap infrastructure for the test's own (the app's `server/db` for the test database, the clock), never the logic under test.
- Code that keeps a credential, a destructive action or a production build in bounds lives in a pure module with its own test, written in the PR that adds the guard.
- A `ui/` component reaches a Nuxt-only global only with a stub in `.storybook/nuxt/` in the same PR: Storybook renders components without the Nuxt app, so an unstubbed global fails the component's own story.
- A helper a second story or test file needs moves into the shared module in the PR that needs it twice: `stories/support/` for the stories, `tests/api/helpers.ts` for the API tests, `tests/support/` for a helper both suites need (it also holds the unit tests' fakes, such as the motion engine's fake element), `tests/e2e/support/` for one only the e2e suite needs. A top-level function whose parameters and body are in two files under `stories/` or `tests/` is such a helper, one short expression excepted.

## Layout

- Desktop is the designed and verified target. Every surface must not break on a phone: no horizontal scroll, nothing unreachable.

## Design

- The look comes from `docs/design_handoff_winnies/` (ADR-0001). Sizes, colours, easings and copy are taken from it, not estimated. For a surface already built, the built app is the reference; the hand-off's frames cover what is not built yet.
- A screen, state, component variant, illustration, icon or Winniebert pose the handoff doesn't cover is flagged, never improvised silently. The human decides case by case what goes back to Claude Design.
- A surface speaks its dialect through `useDialect` where its layout or page is defined (`null` for none). The e2e file pins each surface that exists (`tests/e2e/dialect.spec.ts`).
- A part of a page that shows another surface's components under that surface's Dialect is wrapped in `<DialectPart>` (the Landing's example run, #462): it writes the part's `data-dialect`, gives the part its own motion instance and particle layer, and `dialect-parts.css` gives it the root's tokens back. Only inside a Showcase page, and on the Overlay settings' preview (#688), the Overlay in a page that speaks none; a component that calls `useWinniesMotion()` sits in its slot.
- `app/assets/css/winnies-tokens.css` is the token source; the design pages' `docs/design_handoff_winnies/frames/phone/winnies-tokens.css` is a byte-for-byte copy of it, updated in the same PR. Any other app copy of a handoff file equals the handoff's. A deliberate difference goes in a `winnies:deviation #<issue>` block in the copy, with an entry in `docs/design-deviations.md` that names the issue and says what the handoff needs to take it in, so the block can go.
- A text button is `UiButton`, an icon-only one `UiIconButton` (its `label` is the accessible name). A menu trigger is one of them; a menu item is neither, but in the nav's Sign in menu, whose items are the providers' `SignInButton`s (#575). A bare `<button>` or `<input>` outside `app/components/ui/` fails the lint (`vue/no-restricted-html-elements`); the lint cannot check the choice between the two, the trigger and the item, or the label.
- An icon is `UiIcon` with a name from `MATERIAL_ICON_NAMES`. A new one is its four handoff cuts copied into `app/assets/icons/`, and its name added to the tuple; the `UiIcon` story then shows it. A tabler icon stays `UiTablerIcon` until R3 (#308).

## Motion

- Every animation is a recipe of the motion engine, under its name in `docs/design_handoff_winnies/04-motion-and-sound.md`. No animation library, no `<TransitionGroup>` for list moves (ADR-0003). One exception to the name: the handoff's `niniJump` and `niniHop` are `winniebertJump` and `winniebertHop`, since the mascot is Winniebert in code (#409, `docs/design-deviations.md`).
- Two exceptions. Hover and press are CSS on the motion tokens, not recipes (`ui/button.vue`); the jelly after a click is the recipe `m.release`. The switch knob's slide is the recipe `m.switchSlide`, which has no moment in `04-motion-and-sound.md`: the reference CSS's timing (`--dur-fast`, `--ease-spring`) on `transform`.
- The theme change is the recipe `m.themeReveal`, where the handoff has the wipe (R28): the one recipe that animates `clip-path`, on the View Transition's new picture of the page. In a browser without View Transitions the colours cross-fade instead, a stylesheet transition over `--dur-fast` that holds while `<html data-theme-reveal="fade">` is set (`main.css`): a third exception beside hover and press, since no recipe can animate every element's colours (#506, `docs/design-deviations.md`).
- The Briefing's open and fold (Part 13's disclosure) is the recipe `m.disclose`, the one recipe that animates `height`: the text's wrapper eases, and what stands below follows in the flow. The hand-off names the ease without timing it, and neither it nor the chevron's `m.chevronTurn` has a name there (#766, `docs/design-deviations.md`).
- Minimal's moments (Part 15 of `04-motion-and-sound.md`) have no names there: the `done` card's fade and 8px rise is the recipe `m.doneRise` (#717), and the Overlay's paging in Minimal `m.pageRiseOut` and `m.pageRiseIn` (#720), the rise on the Responsive tier, since Minimal pauses the ambient loops (`docs/design-deviations.md`).
- The drag-over move (R20) is the recipe `m.over`, where the handoff has a stylesheet transition of the same timing (#421, `docs/design-deviations.md`).
- The server renders the reduced-motion end state, and `prefers-reduced-motion` turns all animation off (ADR-0001, ADR-0003).
- One exception: on the Overlay, reduced motion plays the handoff's calm variants (spec #432). The pages crossfade (`m.pageFlipOut`, `m.pageFlipIn`) and the active dot fills (`m.dotFill`), the stamp fades in (`m.stampIn`), and the card and the Complete banner fade in (`m.cardEnter`, `m.bannerDrop`). The Overlay's layout asks for it with `reducedIsCalm`; every other recipe stays off there, and no other surface sets it.
- One more: hold-to-confirm's fill (`m.holdFill`, #507) plays under reduced motion and with Responsive off, on every surface. It is progress, the time left of a hold that stays one second, not decoration; a cancelled hold empties at once there (`m.holdEmpty` is gated).
- One more, on the Changelog: while its rail is mounted, the page scrolls to an anchor smoothly, CSS `scroll-behavior: smooth` on `<html>` behind the rail's `[data-smooth-scroll]` (`main.css`), not a recipe: a press on the rail, the router following the address, Back and Forward (spec #564, #571, `docs/design-deviations.md`). The rail's own list of releases (`[data-rail-list]`, `changelog-rail.vue`) scrolls its current entry into view smoothly the same way (#607). Under Reduce motion, the Preference's or the device's, both jump. No other page sets it.
- One more, on every page: an arrival at an address with a section shows the page at its top and then scrolls smoothly to the section, the router's scroll (`app/router.options.ts`, `utils/section-arrival.ts`) and not a recipe; on a page load the inline `SECTION_ARRIVAL_SCRIPT` keeps the browser from jumping first (#639, `docs/design-deviations.md`). Under Reduce motion it jumps.
- A component reaches its surface's engine through `useWinniesMotion()`, never `createMotionEngine`; a layout calls `provideWinniesMotion()` and renders `<ParticleLayer />`.
- Time on a surface comes from its clock: a component reads `useSurfaceClock()`, a layout the clock its own `provideSurfaceClock()` returned (a component cannot inject what it provides). No component keeps a `setInterval` or `Date.now()` of its own for a displayed time or a tab title, so every digit of a surface changes in the same frame (ADR-0003).

## Copy

- UI copy uses the glossary's words: a Challenge is Won, a Winnie is Complete, the mascot is Winniebert (`GLOSSARY.md`).
- Names in code follow the glossary too, comments included: a Winnie's state is Not started, not `untouched` or `idle`, and the mascot is Winniebert, not `Nini`. No tool checks it. `idle` is in more than a dozen places of today's components, which R3 rebuilds.
- No copy anywhere (app, Landing, Changelog, link-preview cards) says "free", mentions pricing or says "beta": Winnies is free today, and the human wants to stay able to change that without a broken promise. Describing access is fine: "works without an account".

- Every word a person reads or hears comes from the message files, `i18n/locales/en.json` and `de.json` (spec #483), under a key that starts with its surface or area (`nav`, `footer`, `settings`, `account`) and `common` for words several surfaces share. A message is a whole sentence with named values (`{name}`) and plural forms, never glued from pieces. The two files hold the same keys, named values and plural forms: `shared/utils/message-gaps.ts` fails the unit tests and the build otherwise. English by design: the text tags, the Preview Cards, a language's own name ("English", "Deutsch"), and the Landing hero's progress pill (`landing.hero.won`, "{won} / {total} won", short so more of Winniebert stays visible, #629). Two exceptions: a Shared View's text tags and its Preview Card speak its Owner's language, and English when they chose none (#611, ADR 0008 as amended); the Changelog's text tags and Preview Card speak the page's language (#641).
- A Release is written in every language (#641): one file per Release and language, `content/releases/<language>/<version>.md`, the same version, date and name in each, the name never translated; only the notes differ. The build fails on a Release one language lacks (`shared/utils/release-files.ts`).
- The server says what, the client says how (spec #483). A route refuses or fails with `apiError(code, values)`: a code of `shared/utils/api-error.ts` and its values, never a sentence. One exception: `noSuchRoute` (`server/utils/api-error.ts`) answers Nitro's own 404 sentence byte for byte, so a route that must not say it exists (the admin API) cannot be told from an address without a route. A schema's zod message is a `FieldErrorCode`. The client words both in `app/utils/api-error.ts` (`apiErrorMessage`, `fieldErrorMessage`, `serverFieldError`); a new code fails the typecheck until it has its message there, and the unit test until it has its sentence in both languages.
- A pure text module (a toast, a refusal, an announcement, a tab title) takes the translate function as a parameter, typed `Translate` (`app/utils/translate.ts`), and a constant that names a label holds its `MessageKey`. A component hands it `useI18n().t`; a node test hands it `translatorFor("en")` or `translatorFor("de")` (`tests/support/translator.ts`), which is vue-i18n over the real files.
- A component's template says nothing bare: its text and its text attributes (`title`, `aria-label`, `placeholder`, and our components' `label`, `hint`, `tooltip`, `subject`) are a `$t(...)`. `vue/no-bare-strings-in-template` checks it (`eslint.config.mjs`, block `no-bare-strings`); punctuation, digits and the wordmark's "winnies" pass. Left out: the Preview Cards (`OgImage/`), whose Landing card takes its line from the messages in the language it is given, English but on the Changelog (#641), and whose Shared View card takes its words from `sharedCardLook` in its Owner's language (#611), and a Gone Overlay, English by design. A string in `<script>` or a `.ts` module it cannot see: the review does.
- A play function asks the message files for its words (`t` and `inLanguage` of `stories/support/words.ts`), so the `german` story run passes too.

## Environment

- A new environment variable lives in the five places the README names (README § Environment variables), in the same PR.
