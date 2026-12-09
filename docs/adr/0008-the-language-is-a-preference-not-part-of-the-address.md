# The language is a Preference, not part of the address

Winnies speaks English and German from 1.2.0. Which one a person gets is part of their Preference, like the theme: a signed-in Owner's account holds it, anyone signed out has a cookie, and someone who never chose gets German if their browser lists German first and English otherwise. Superseded by ADR 0010 from 1.6.3: someone who never chose gets English. No address carries a language: there is no `/de`, and `/shared/<slug>` is one address for every Viewer.

A Share Link is posted in a chat and opened by Viewers of both languages, and the Overlay's address is pasted into OBS once and has to keep working when its Owner changes language. A language in the address would make the person who posts a link choose the language for everyone who opens it. The theme already works this way, so the app has one mechanism for a person's choices instead of two.

Rejected: a `/de` prefix on every route (two addresses per Share Link, and a link's language is the poster's, not the reader's); a prefix on the Landing and the legal pages only (search engines could index a German Landing, but the app would have two rules for where the language comes from); a `?lang=` parameter on the Overlay (the Streamer would have to edit OBS to change it).

## Consequences

- Search engines and unfurlers send no Preference and get English. The German Landing is not indexed, and Preview Cards and text tags are English only. That is accepted for an app whose visitors arrive through links from streams. Amended by 1.5.0 (#602): a Shared View's Preview Card speaks its Owner's chosen language, as the Overlay does, and English when they chose none. Amended by 1.6.2 (#641): the Changelog's text tags and Preview Card speak the language its page is served in, which for an unfurler is English unless it asks for German.
- The server resolves the language before it renders, so a page never flashes in the other language.
- The Overlay has no Preference inside OBS. It speaks its Owner's language, which its snapshot carries.
- The i18n module's own detection and cookie stay off: the Preference decides.
- Adding a prefix later would mean new addresses for the Landing and redirects for the old ones; Share Links would stay without one.
