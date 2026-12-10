<!-- app/components/ui/menu-item.vue -->
<script setup lang="ts">
import type { MaterialIconName } from "~/utils/material-icons";

// An item of `UiMenu` (#313), also its separator. A real <button role="menuitem">, so Enter and Space are its click and
// `class`, `data-*` and `@click` of the caller fall through to it: no `click` emit is declared. The menu owns the focus
// (`tabindex="-1"`, it moves it with the keys) and reads `[data-menu-label]` for type-ahead.
// The look is the prototype's item: 44px, radius 22px (no token). In a phone's sheet it is 52px at 16px, radius 20px (#673). Hover and focus fill with the sunken colour and the ring
// sits inside the item (offset -2px), so the panel's `overflow` never clips it. R32: no transition on either. A state's
// selector matches the real pseudo-class or the story's hook class (`is-hover`, `is-focus`). No comment sits between the
// two roots of the template: it would make the root a fragment, and `@click` would reach no button.
//
// With `to` the item is a link instead (#584, the account menu's Admin): a `<NuxtLink role="menuitem">` of the same
// look, which the menu finds, focuses and closes on like any item. Enter is a link's own click; Space is not, so the
// item clicks itself on it, as a menu item must (07-accessibility.md). A link is never disabled.
//
// An item can lead to more items inside the same menu (`submenu`, a Player's Put on…, #683): it says so with
// `aria-haspopup` and a trailing chevron, and its click leaves the menu open (`stay`, which a Back item has too). A
// `detail` is a second, muted line under the label: a Challenge's Win Condition in Put on…; the item grows to hold it.
// The label alone names the item, and the detail describes it. A check box item (`checkbox`, Put on… with "several at
// once", #684) looks as a radio item does: ticked, the sunken fill and the trailing check.
const props = withDefaults(defineProps<{
  /** Where the item leads: it is a link then, not a button. */
  to?: string;
  /** The leading glyph. */
  icon?: MaterialIconName;
  /** Right-aligned text: a date, a shortcut, "soon". */
  meta?: string;
  /** The marked item: a sunken fill, a trailing check and `aria-current`. Opening the menu focuses it. */
  current?: boolean;
  /** One of a menu's radio items (`menuitemradio`, #725), which picks one of several: it says `aria-checked`. */
  radio?: boolean;
  /** One of a menu's check box items (`menuitemcheckbox`, #684), any number of which are ticked: it says `aria-checked`. */
  checkbox?: boolean;
  /** With `radio` or `checkbox`: picked or ticked, with the look of `current`. Opening the menu focuses the first such. */
  checked?: boolean;
  /** Cherry text. The word and the icon carry it too. */
  danger?: boolean;
  /** Takes no focus and no click, and every key skips it. */
  disabled?: boolean;
  /** Draws a rule instead; every other prop is ignored. */
  separator?: boolean;
  /** A muted second line under the label; type-ahead reads the label alone. */
  detail?: string;
  /** Leads to more items in the same menu: a trailing chevron, and the click leaves the menu open. */
  submenu?: boolean;
  /** The click leaves the menu open: the item changes what the menu shows (a Back item). */
  stay?: boolean;
}>(), {
  to: undefined,
  icon: undefined,
  meta: undefined,
  current: false,
  radio: false,
  checkbox: false,
  checked: false,
  danger: false,
  disabled: false,
  separator: false,
  detail: undefined,
  submenu: false,
  stay: false,
});

const NuxtLink = resolveComponent("NuxtLink");
const detailId = useId();
// What makes the root a link or a button; everything else is the same for both.
const root = computed(() => props.to === undefined
  ? {
      is: "button",
      attrs: { type: "button", disabled: props.disabled },
    }
  : {
      is: NuxtLink,
      attrs: { to: props.to },
    });

/**
 * Space on a link item: its click, which a button has by itself.
 * @param event the key press, on the item
 */
function onSpace(event: KeyboardEvent) {
  if (props.to === undefined)
    return;
  event.preventDefault();
  (event.currentTarget as HTMLElement).click();
}
</script>

<template>
  <div
    v-if="separator"
    role="separator"
    class="mx-2.5 my-1 h-0.5 flex-none rounded-[2px] bg-surface-sunken"
  />
  <component
    :is="root.is"
    v-else
    v-bind="root.attrs"
    :role="radio ? 'menuitemradio' : checkbox ? 'menuitemcheckbox' : 'menuitem'"
    tabindex="-1"
    :aria-current="current ? 'true' : undefined"
    :aria-checked="radio || checkbox ? String(checked) : undefined"
    :aria-haspopup="submenu ? 'menu' : undefined"
    :aria-describedby="detail ? detailId : undefined"
    :data-menu-stay="submenu || stay ? '' : undefined"
    class="box-border flex w-full flex-none appearance-none items-center gap-3 rounded-[22px] border-0 px-3.5 text-left font-body text-sm leading-none [font-weight:var(--font-weight-strong)] no-underline disabled:opacity-45 max-sm:gap-3.5 max-sm:rounded-[20px] max-sm:text-base [&:is(:focus,.is-focus)]:bg-surface-sunken [&:is(:focus-visible,.is-focus)]:outline-[length:var(--focus-width)] [&:is(:focus-visible,.is-focus)]:-outline-offset-2 [&:is(:focus-visible,.is-focus)]:outline-focus [&:is(:focus-visible,.is-focus)]:outline-solid [&:is(:hover,.is-hover):not(:disabled)]:bg-surface-sunken"
    :class="[
      current || checked ? 'bg-surface-sunken' : 'bg-transparent',
      danger ? 'text-danger-text' : 'text-text',
      disabled ? '' : 'cursor-pointer',
      detail ? 'min-h-11 py-2 max-sm:min-h-13' : 'h-11 max-sm:h-13',
    ]"
    @keydown.space="onSpace"
  >
    <UiIcon
      v-if="icon"
      :name="icon"
      size="md"
    />
    <span v-if="detail" class="flex min-w-0 flex-1 flex-col gap-1">
      <span data-menu-label class="truncate text-left">
        <slot />
      </span>
      <span
        :id="detailId"
        data-menu-detail
        aria-hidden="true"
        class="truncate text-left text-xs [font-weight:var(--font-weight-strong)] text-text-muted"
      >{{ detail }}</span>
    </span>
    <span
      v-else
      data-menu-label
      class="min-w-0 flex-1 truncate text-left"
    >
      <slot />
    </span>
    <span
      v-if="meta"
      class="flex-none text-2xs [font-weight:var(--font-weight-heavy)] text-text-muted"
    >{{ meta }}</span>
    <UiIcon
      v-if="current || checked"
      name="check"
      size="md"
      :weight="700"
    />
    <UiIcon
      v-else-if="submenu"
      name="chevron_right"
      size="md"
    />
  </component>
</template>
