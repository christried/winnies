# A language nobody chose is English

From 1.6.3 someone who never chose a language gets English, whatever their browser lists. German comes only from a choice: the Preference in the cog menu, which a signed-in Owner's account keeps and a signed-out browser keeps in its cookie. This replaces the part of ADR 0008 that gave German to a browser listing German first; the rest of 0008 stands.

Winnies is watched through links from streams, and one Share Link reaches Viewers of many languages. A page that changes its language with the browser looks different for the same link, depending on who opens it, and the Owner who tests their link sees another page than their audience. One default makes the first view the same for everyone; the person who wants German chooses it once.

Rejected: German if the browser lists German first (the rule of 0008, the behaviour this replaces); German if the browser lists German anywhere (the same problem, for more people); German for everyone (most of an English-speaking stream's audience would get a language they don't read).

## Consequences

- A signed-out visitor whose browser asked for German and who never chose sees English from 1.6.3 on, until they choose German.
- An Owner who never chose sees English too; one who chose keeps their choice.
- The request's `Accept-Language` no longer decides a page's language. Preview Cards are unchanged: a Shared View's speaks its Owner's chosen language and English otherwise, and the Changelog's speaks English unless a choice says otherwise.
