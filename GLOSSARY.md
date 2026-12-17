# Winnies

Winnies tracks gaming challenge runs: a streamer builds a list of challenges, times each one and the run as a whole, and shows progress to an audience live.

## Language

### The run

**Winnie**:
A named list of Challenges that a Streamer runs as one effort. It has one Total Timer and is Complete when every Challenge is Won.
_Avoid_: run, list, session

**Challenge**:
One game, in an optional Variant, that has to be won inside a Winnie. It has its own Challenge Timer and an optional Counter.
_Avoid_: task, entry, item

**Game**:
One game as the Catalog knows it. Every Challenge whose game reads the same points to it, across all Owners; the Challenge keeps the text its Owner typed, and the Game has a name of its own, which an Admin can fix without changing any Challenge. When an Admin merges two Games that are one game (CS2 and Counter-Strike 2), their Challenges point to the one kept, and so does whatever is typed later as either.
_Avoid_: title, entry

**Catalog**:
Every Game, and every Variant played in it, that any Owner but a dev Owner has put in a Challenge, offered while an Owner types a Challenge, the most played first. What an Admin rejected is never offered.
_Avoid_: library, database, suggestions (see Suggestion)

**Surprise**:
The Challenges Winnies draws from the Catalog to fill about the time an Owner has, a mix of Genres, which the Owner rerolls or removes before creating a Winnie from them, or before adding them to a Winnie that has no Challenges yet. It draws only Approved Variants of Approved Games that have an Expected time, each Game once, and never shows a time. It may give a Countable Variant a Counter, with a Target of at most as many Units as fit in two hours by its Expected time, and at least one. The Winnie it makes or fills is like any other, with no tie to the Catalog.
_Avoid_: mix, random Winnie, generated Winnie

**Suggestion**:
One Challenge Winnies draws from the Catalog for a Winnie, from the Genres the Owner picks or from all of them, which the Owner rerolls until they take it into the Winnie. It draws as a Surprise does, never a Game the Winnie already has, never the one it just showed if another is left, and never shows a time. It may give a Countable Variant a Counter as a Surprise does. Taken, it is a Challenge like any other, with no tie to the Catalog.
_Avoid_: tip, recommendation, roll, suggestions (what the Catalog offers while an Owner types)

**Variant**:
Which take on a Challenge's game is played: a mode, a format, a category or a rule that makes it hard (e.g. "ARAM", "3v3", "Any%", "No deaths"). A Challenge holds it as text; the Catalog knows each Variant played in a Game, none included, the way it knows Games, with a name of its own that an Admin can fix and merge.
_Avoid_: Win Condition (its old name: it read as a rule for winning), spec and winCondition (its code names, the Challenge's and the Catalog's), rule, category (see Genre), mode (see Game Mode)

**Countable**:
A Variant that can be played as many times over as one Challenge ("Wins", "Stars": 1, 3 or 120 of them), so that its Expected time is for one Unit. An Admin marks it; until an Admin has, a Variant is Countable when any of its Challenges whose time counts had a Counter.
_Avoid_: scalable, stackable, repeatable

**Unit**:
One step of a Counter, the measure of a Countable Variant's Expected time. A Won Challenge without a Counter is one Unit; one with a Counter is as many as its Counter stood at, Overshoot included.
_Avoid_: step, count, repetition

**Genre**:
A kind of game from Winnies' own list, which Admins keep: they add Genres, rename them, describe them and delete them (e.g. Platformer). An Approved Game has one to three: Winnies sorts it into them when an Admin asks, or an Admin sets them, and an Admin's choice is never overwritten, except by deleting a Genre. A Game that loses its last Genre that way is sorted again. A Game that fits none is marked so until the list grows.
_Avoid_: category, tag, type

**Expected time**:
How long one Unit of a Variant of a Game usually takes: drawn from the times of its Won Challenges that an Admin let count, each over its Units, or set by an Admin. For a Variant that isn't Countable, a Unit is the whole Challenge. Nobody outside the admin panel ever sees it.
_Avoid_: estimate, average time, duration

**Review**:
An Admin's decision on a Game or on a Variant of a Game: **Approved** or **Rejected**; until then it is **Unreviewed**, and an Admin can change it at any time. Rejected is never suggested and its Challenges stay in their Winnies as they are. Approving a Variant approves its Game; rejecting a Game takes its Variants out with it.
_Avoid_: moderation, approval (one of its outcomes), vetting

**Time check**:
An Admin's look at the time of one Won Challenge: it **Counts** towards its Variant's Expected time or it **Doesn't count** (a forgotten timer, a test, a joke). A Won Challenge with no time, or whose Game or Variant is Rejected, gets none. A Challenge won again with another time, or moved to another Variant, is checked again; a time that counts stays counted after its Challenge is deleted. An Admin can correct the time and the Units a Time check counts with; the Challenge keeps its own.
_Avoid_: time review, verification

**Note**:
A Challenge's optional plain text for its Viewers, up to 200 characters, written by the Owner. It shows on the Workspace and the Shared View, never on the Overlay, and a Copy carries it.
_Avoid_: comment, description, memo

**Briefing**:
A Winnie's optional plain text for everyone who plays or watches it, up to 1000 characters, written by the Owner: what to know or do before playing, like downloads, accounts or a tutorial. It shows on the Workspace and prominently on the Shared View, open there while the Winnie is Not started; never on the Overlay. A Copy carries it.
_Avoid_: Winnie Note, note (a Challenge's), description, info

**Won**:
A Challenge state the Owner sets explicitly, or that a Counter sets on reaching its Target. Un-winning reverses it and puts a Counter one below its Target, so a Counter at or over its Target always means Won.
_Avoid_: done, finished, completed (reserved for the Winnie)

**Complete**:
A Winnie with at least one Challenge, all of them Won. All timers stop. Only the first time a Winnie becomes Complete is celebrated, in a Gauntlet the first time in each Run; becoming Complete again after an un-win is not.
_Avoid_: won (reserved for Challenges), finished

**Winnie state**:
Where a Winnie stands, read off its Total Timer: **Not started** (the Total Timer has never run), **Running** (it runs), **Paused** (it has run and is stopped), **Given up** (which beats those three) or **Complete** (which beats the other four). Un-winning a Challenge of a Complete Winnie makes it Paused.
_Avoid_: idle (it blurs Not started and Paused)

**Given up**:
A Winnie whose Owner gave it up: only a Running or Paused one can be, never a Complete one. Giving up stops all its timers, and the Winnie stays as it is until the Owner picks it up again, which makes it Paused. Its name, Winnie settings, a Copy and deleting it still work.
_Avoid_: abandoned, failed, lost, Loss (a Challenge's failed try)

**Copy**:
A new Winnie made from another Winnie's Challenges, started fresh, with no tie to the original. An Owner makes one with Duplicate in the Workspace, and anyone signed in makes one with Play this myself! on a Shared View.
_Avoid_: clone, fork, remix

**Total Timer**:
The Winnie-wide stopwatch. Starting the Winnie or any Challenge Timer starts it. It keeps running while no Challenge Timer runs; only pausing the Winnie, giving it up or the Winnie becoming Complete stops it. Pausing the Winnie pauses every Challenge Timer and remembers which were running, so starting the Winnie again resumes exactly those. A pause from Still running? takes back the time it last ran alone, with no Challenge Timer running.

**Still running?**:
The Workspace's question once a Winnie's Total Timer has run for 30 minutes with no Challenge Timer running. Its Pause pauses the Winnie as of the moment the Total Timer began running alone; Keep running asks again 30 minutes later. Nothing pauses without the Owner.
_Avoid_: idle check, timeout, auto-pause

**Last played**:
The last moment a Winnie was played: starting the Winnie, starting a Challenge Timer while the Total Timer is stopped, pausing the Winnie, giving it up, or the Winnie becoming Complete. Becoming Complete sets it also when the Total Timer is stopped. A pause from Still running? sets it to the moment it pauses from. Nothing else sets it: a rename, a Challenge added, edited, moved, pinned or deleted, picking a Given up Winnie up again, and a Copy being made are not play, and a Copy starts with none. A Winnie whose Total Timer has never run and that has never become Complete has none. While the Total Timer runs, the Winnie counts as played today.
_Avoid_: last updated, last used, last opened

**Challenge Timer**:
A Challenge's own stopwatch, accumulating time across starts and pauses.

**Counter**:
An optional per-Challenge tally with a **Target**; reaching the Target wins the Challenge. It can count on past its Target, the Challenge staying Won, and how far past is its **Overshoot**. Lowering it below its Target un-wins a Won Challenge.
_Avoid_: progress, score

**Loss**:
A failed try at a Challenge, recorded by the Owner on a Winnie that tracks Losses. Tracking is one of the Winnie settings, for all its Challenges at once; a Gauntlet always tracks them. Losses never affect Won or Complete, except the Loss that takes a Gauntlet's last Life; a Won Challenge's Losses are locked until it is un-won.
_Avoid_: fail, death, attempt

**Pinned**:
A Challenge the Owner keeps at the top of the list, above unpinned open Challenges. Once Won it sorts with the other Won Challenges and stays Pinned, so un-winning brings it back to the top. A Gauntlet played In order has no Pinned Challenges.

**Open**:
A Challenge that is not Won.
_Avoid_: unwon, pending, active

**Group**:
One of the three bands a Winnie's Challenges sort into, top to bottom: Pinned (Pinned and Open), Open (unpinned and Open) and Won. The Owner orders Challenges within a Group; a Challenge changes Group only by being pinned, unpinned, won or un-won, never by being moved.
_Avoid_: section, bucket, category

**Game Mode**:
The ruleset a Winnie plays by: **Standard** (win every Challenge, the default) or **Gauntlet**. The Owner picks it when creating the Winnie and can change it later; changing it drops the settings of the Game Mode it leaves and that mode's record, never the Winnie's Wins, timers or Counters. A Copy carries it.
_Avoid_: mode alone, game type, ruleset as a name

**Gauntlet**:
The Game Mode of a run with real stakes, where a Loss can cost everything: the Winnie has a number of Lives, and the Loss that takes the last one is a Reset. It is won by winning every Challenge within one Run.
_Avoid_: hardcore, challenge run

**Run**:
One go at a Gauntlet, from its creation or a Reset to the next Reset, numbered from 1. Each Run keeps its own time and Losses for every Challenge and how it ended, beside the Challenge's totals across all Runs. A Copy starts at Run 1 with no earlier Runs.
_Avoid_: attempt, try, round; the Winnie itself is never a Run

**Runs**:
A Gauntlet's record of its Runs, which the Owner opens from the Winnie and Viewers from the Shared View: for each Run how long it lasted and which Challenge ended it, and for each Challenge its time, its Losses and whether it was Won, ended the Run or stayed Open. Giving up is never a Reset: picking a Gauntlet up again goes on in the same Run.
_Avoid_: history, log, stats (the Completion statistics are something else)

**Lives**:
How many Losses a Run can take, 1 to 99, one by default; each Loss costs one Life, and the Loss that takes the last is a Reset. They are **Shared**, one pool for the whole Winnie (the default), or **Per Challenge**, the same number for each Challenge on its own, so that any Challenge losing its last Life resets everything.
_Avoid_: attempts, tries, hearts

**In order**:
A Gauntlet's choice that its Challenges be won top to bottom: only the topmost Open Challenge can be played, none is Pinned, and once a Run is played its order is fixed until the Reset.
_Avoid_: sequential, fixed order, linked

**Reset**:
The end of a Run: every Won Challenge is Open again, every Counter back to zero and every Challenge Timer paused, the Lives full and the next Run begun. The time and Losses of every Challenge across all Runs stay, and so does the Total Timer, which keeps running. The Owner confirms the Loss that causes it, and it cannot be undone.
_Avoid_: wipe, restart, game over

**Winnie settings**:
A Winnie's own choices beyond its name and its Challenges: its Game Mode, a Gauntlet's Lives and whether it is played In order, whether it tracks Losses, whether it has Players and whether a Player can be on several Challenges at once, and its Discord notifications. The Owner sets them under Advanced settings when creating the Winnie, and later through Settings in its menu. A Copy carries them, except the Discord notifications; a Copy made with Play this myself! starts with Players off and no Players, while Duplicate brings the Players along on the Bench.
_Avoid_: options, configuration, Preference (a person's, not a Winnie's)

**Discord notification**:
A message Winnies posts to the Discord channel of a Winnie's webhook. The Owner sets the webhook and has five switches, all off at first: a post each time one of its Challenges is Won, the **Celebration**, a post for each Loss while the Winnie tracks Losses, a post when the Owner gives the Winnie up, and in a Gauntlet a loud post for each Reset, which takes the place of the Loss post of the Loss that causes it. A Copy never carries the webhook or the switches.
_Avoid_: alert, ping, Discord message

**Celebration**:
The one loud Discord notification a Winnie gets the first time it becomes Complete, in a Gauntlet the first time in each Run. It takes the place of the Won post of the Challenge that completes it, so the channel gets one message, not two. Becoming Complete again after an un-win gets none.
_Avoid_: Complete post, completion message

**Quota**:
How many Winnies, Challenges and Avatar uploads an Owner may create in any rolling 24 hours. It counts creations, so deleting gives nothing back; removing an Avatar or going back to the sign-in picture creates nothing.
_Avoid_: limit (that's the cap on a field or on a Winnie's Challenges), daily cap

### People

**Owner**:
The signed-in user who created a Winnie. Only the Owner can change it. One person is one Owner, whether they sign in with Discord or with Twitch: the same email is the same Owner.

**Display name**:
The name Winnies shows for an Owner. It starts as the name their first sign-in brought and the Owner changes it on their Profile; a later sign-in never overwrites it. Only the Owner and Admins see it: no public surface names an Owner.
_Avoid_: username, nickname, handle

**Avatar**:
The picture Winnies shows for an Owner: one they uploaded on their Profile, else the picture their first sign-in brought, else their initial. Like the Display name, only the Owner and Admins see it.
_Avoid_: profile picture, icon

**Streamer**:
An Owner running a Winnie in front of an audience, typically with the Overlay on stream. Same account as an Owner; the term names the context, not a role.

**Admin**:
An Owner with the role `admin`, who can see and repair every Winnie and Owner in the admin panel at `/admin`. For everyone else the panel does not exist. The first Admin is set by hand in the database; every later one is made in the panel.
_Avoid_: moderator, superuser, staff

**dev Owner**:
An Owner made by `/api/dev/sign-in` instead of a provider, on `pnpm dev`, on staging and on next; no production build has the route. Its email ends in `@dev.winnies.invalid`, and `?as=<name>` picks which one, each with its own Winnies and Quota. The dev Owner `admin` is an Admin. A dev Owner's Challenges never reach the Catalog. A dev Owner's data is the only data on staging an agent may change.
_Avoid_: test user, fake account, throwaway Owner (the API and e2e tests' own sign-in, which lives in test code)

**Viewer**:
Anyone watching a Winnie through its Share Link, signed in or not. Read-only.
_Avoid_: guest, visitor (except on the Landing page)

**Player**:
A named member of the team that plays a Winnie, on a Winnie that has Players switched on. The Owner adds, renames and removes Players on the Bench and puts them on Challenges to show who plays what; a Challenge shows its Players' initials. A Player is a name, not an account, and Viewers see it.
_Avoid_: member, participant, user

**Bench**:
Where a Winnie's Players stand while they are on no Challenge, and where the Owner adds, renames and removes them. Where a Player can be on several Challenges at once, every Player stays on it, so the Owner puts them on as many Challenges as they like from there. Winning a Challenge sends its Players back to the Bench and leaves them on it as its Winners.
_Avoid_: pool, lobby, roster

**All**:
A Challenge's mark that the whole team plays it, in place of single Players: it shows "All" instead of initials. Where a Player can be on several Challenges at once, it moves no Player off the Bench or another Challenge. Where a Player cannot, All puts every Player on that Challenge: it takes them off every other Challenge and All off every other Challenge, and putting a single Player on another Challenge takes All off, the other Players going back to the Bench. It can only be put on a Winnie that has Players. Winning the Challenge ends it, as it sends single Players back to the Bench.
_Avoid_: everyone, team (as a name)

**Winners**:
The Players who stood on a Challenge the moment it was Won, or its All, each with the name they had then: they stay on it, faded but in their Players' colours and no longer movable, while the Players themselves go back to the Bench. A later rename changes none of them, and removing a Player leaves them. Un-winning the Challenge puts each Winner whose Player is still there back on it as that Player, where a Player can be on several Challenges at once or that Player stands on the Bench, and a Winning All back as All, where a Player can be on several Challenges at once or every Player stands on the Bench; then it forgets them, as a Reset does without putting anyone back; switching Players off hides them with the rest of the team, and switching it on shows them again. A Copy has none. Viewers see them.
_Avoid_: winning team, played by, history

**Preference**:
A person's choice of Theme, of Look, of Reduce motion and of language (English or German). A signed-in Owner's is their account's; anyone signed out has their browser's. A language nobody chose is English, whatever the browser lists.
_Avoid_: setting (see Winnie settings), option

### Surfaces

**Workspace**:
The Owner's signed-in view at `/`, where Winnies are created, run and edited. The name is for specs and code: the app itself says "My Winnies".
_Avoid_: dashboard, app page

**Profile**:
The signed-in Owner's own page at `/profile`, reached through "Profile" in the account menu: their Winnies at a glance, their Display name, their Avatar and their linked accounts.
_Avoid_: dashboard (see Workspace), account page, settings

**Share Link**:
The permanent public URL of one Winnie: the Winnie's name followed by a code of six characters. Only the code identifies the Winnie; the name part follows the Winnie's current name, and an address with an older name, or in the old `/shared/` form, leads to the current one. It cannot be rotated or revoked.
_Avoid_: slug (the code's name in code), share URL

**Shared View**:
The read-only live page a Share Link opens.

**Overlay**:
The compact, auto-paging view of a Winnie made to sit in an OBS browser source over gameplay.
_Avoid_: widget, stream view

**Overlay settings**:
An Owner's choices of how their Overlay looks on stream: what it shows, its Look, font, width, size, colours, background, paging and motion. They are the Owner's, not a Winnie's: the same for every Winnie they put on stream, whatever the Owner's own Preference.
_Avoid_: Overlay theme, Winnie settings (a Winnie's own), Preference (how the app looks to a person)

**Gone**:
What a Share Link's Shared View and Overlay show once its Winnie is deleted, or when no Winnie ever had that link. It is their own state, never the 404 page.
_Avoid_: not found, deleted page, 404

**Landing**:
The page that presents Winnies: what a signed-out visitor sees at `/`, and the only place to sign in. A signed-in Owner's `/` is their Workspace; they reach the Landing at `/home`, through the wordmark or a footer's Home link.

**Example run**:
The Landing's demonstration: a script that plays the handoff's sample Winnie by itself as a Workspace card. On request it shows the same Winnie a second time, as the Overlay over gameplay or as the Shared View, one of the two at a time. A visitor can take over with the Workspace card's toggles, which switches its Autoplay off, and Replay demo starts it again from the sample. It is not a Winnie: nothing is fetched or stored, and its Share Link is made up.
_Avoid_: demo Winnie, live demo, sample run

**Changelog**:
The public page at `/changelog` that lists each release, newest first, and what comes next.
_Avoid_: release notes page, news

**Release**:
A version of Winnies that reaches production: a number, a name, a date and its notes, written in every language Winnies speaks. Its name is the same in every language, never translated.
_Avoid_: update, version (the number alone), patch

**What's new**:
The dialog that shows a signed-in Owner each Release they haven't seen yet, once, on the Workspace or the Profile. A new account has seen the current Release; an account that never saw one is shown only the newest. Closing it in any way, or opening the Changelog, counts as seen.
_Avoid_: release pop-up, news, changelog popup

**Preview Card**:
The picture and text a chat app or social network shows when someone posts a link to the Landing, the Changelog or a Shared View. It is a snapshot of the moment it was made, never live, so it shows no running timer. A Shared View's speaks its Owner's chosen language, English if they chose none; the Changelog's speaks the page's language.
_Avoid_: OG image, thumbnail, embed

**Look**:
How loud Winnies looks: **Kawaii** (pastel clay, Winniebert, Faces, confetti; the default) or **Minimal** (calm and plain, none of those). In the app it is a Preference and holds on every surface but the Showcase pages (the Landing, the Changelog, the Imprint and the Privacy Policy), which stay Kawaii; a Viewer's own Look holds on the Shared View. On the Overlay its Owner's Overlay settings choose it. It sits across the Dialects, which say where a surface is read.
_Avoid_: Theme (light or dark), style, skin, Calm (the Overlay's motion), No-Kawaii, Less-Kawaii

**Theme**:
Whether Winnies is light or dark: **Light**, **Dark** or **System** (whatever the device uses; the default). A Preference beside the Look, and named "Theme" above its choice in both languages, so the two read as separate. The Overlay has none: its Overlay settings' background says light or dark.
_Avoid_: Look, mode, colour scheme, design

**Dialect**:
The look a surface speaks: Broadcast (the Shared View and the Overlay, built to be read at a distance on stream) or Showcase (the Landing and the Changelog, the poster-like look). The Workspace speaks none. A page speaks one Dialect; a part of it can speak another, as the three parts of the Example run do on the Landing.
_Avoid_: Theme (the light or dark Preference), skin, mode (Game Mode), variant

### Character

**Winniebert**:
The Winnies mascot, a white mochi whose face shows how the Winnie is going. Appears on the Workspace, the Shared View, the Landing and the Changelog, and small on the Overlay when its Owner's Overlay settings show him; never in the Minimal Look, except tiny as Kawaii's picture where a Look is chosen.
_Avoid_: Nini (the design handoff's name for it), mascot as a name

**Boop**:
A press on Winniebert: he hops, throws confetti and shows Cheer for a moment, then his Mood again. It is the presser's own; nobody else sees it and nothing is stored.
_Avoid_: poke, tap, click as a name

**Face**:
The small face on a Challenge's row that shows how that Challenge is going. It appears on the Workspace, the Shared View and the Overlay, never in the Minimal Look.
_Avoid_: face-disc (the design handoff's name for it), emoji, avatar

**Mood**:
The expression a Face or Winniebert shows. A Face is Ready (never started), Snooze (has time, not running), at a Fatigue stage (running), or, once Won, Too easy, Won or Finally by how long its Challenge Timer ran; every Face shows Party when the Winnie is Complete and Glum when it is Given up, Won and never-started ones included. In a Gauntlet a Face reads its Challenge's time in the current Run, so a Reset makes every Face Ready again. Winniebert is Ready, Snooze, at a Fatigue stage, Cheer for a moment after a Won, Party, or Glum. A Winnie picked up again is Paused and shows Snooze.
_Avoid_: emotion, state (the Winnie state), expression as a name

**Fatigue**:
How worn a Face or Winniebert looks, in six stages read off a Challenge Timer's accumulated time: Fired up, Locked in, Sweating, Fumes, Grumpy, Fuming. It is the part of a Mood that depends on time.
_Avoid_: tiredness, mood (the whole expression, of which Fatigue is one part)

## German

The app's words in German (spec #483, user story 29), the same everywhere: in the message files `i18n/locales/de.json`,
and in specs and tickets that write German. A German speaker is addressed with "du". The names stay English where the
table says so; what an Owner typed and the Example run's sample are never translated.

| Term                           | German                                            |
| ------------------------------ | ------------------------------------------------- |
| Winnie                         | Winnie (die Winnie)                               |
| Challenge                      | Challenge (die Challenge)                         |
| Overlay                        | Overlay (das Overlay)                             |
| Won                            | Gewonnen                                          |
| Open                           | Offen                                             |
| Pinned                         | Angepinnt                                         |
| Complete                       | Fertig (never „komplett“)                         |
| Not started, Running, Paused   | Nicht gestartet, Läuft, Pausiert                  |
| Given up                       | Aufgegeben                                        |
| Glum (the Mood)                | Geknickt                                          |
| Total Timer                    | Gesamt-Timer                                      |
| Challenge Timer                | Challenge-Timer                                   |
| Counter                        | Zähler                                            |
| Target                         | Ziel                                              |
| Overshoot                      | über dem Ziel („12 über dem Ziel“)                |
| Loss                           | Niederlage (die Niederlage)                       |
| Game Mode                      | Spielmodus (der Spielmodus)                       |
| Standard, Gauntlet             | Standard, Gauntlet (der Gauntlet)                 |
| Run                            | Run (der Run)                                     |
| Lives, Shared, Per Challenge   | Leben, Geteilt, Pro Challenge                     |
| Reset                          | Reset (der Reset), zurückgesetzt                  |
| In order                       | Der Reihe nach                                    |
| Runs (the record)              | Runs                                              |
| Variant                        | Variante (die Variante)                           |
| Game                           | Spiel (das Spiel)                                 |
| Catalog                        | Katalog (der Katalog)                             |
| Expected time                  | Erwartungszeit                                    |
| Countable, Unit                | zählbar, Einheit (die Einheit; „je Einheit“)      |
| Genre                          | Genre (das Genre)                                 |
| Surprise                       | Überraschung (die Überraschung), „Überrasch mich“ |
| Suggestion                     | Vorschlag (der Vorschlag), „Vorschlagen“          |
| Review                         | Prüfung                                           |
| Unreviewed, Approved, Rejected | Ungeprüft, Freigegeben, Abgelehnt                 |
| Time check                     | Zeitprüfung                                       |
| Counts, Doesn't count          | Zählt, Zählt nicht                                |
| Note                           | Notiz (die Notiz)                                 |
| Briefing                       | Briefing (das Briefing)                           |
| Last played                    | Zuletzt gespielt                                  |
| Copy                           | Kopie                                             |
| Shared View                    | Zuschauer-Ansicht                                 |
| My Winnies (the Workspace)     | Meine Winnies                                     |
| Workspace (specs and code)     | Workspace (der Workspace)                         |
| Example run                    | Beispiel-Run                                      |
| Changelog                      | Changelog                                         |
| Release                        | Release (das Release)                             |
| What's new                     | Was ist neu                                       |
| Owner                          | Owner                                             |
| Admin                          | Admin (der Admin)                                 |
| Display name                   | Anzeigename                                       |
| Avatar                         | Avatar (der Avatar)                               |
| Player                         | Spieler (der Spieler)                             |
| Bench                          | Bank (die Bank)                                   |
| All (on a Challenge)           | Alle                                              |
| Winners                        | Sieger (die Sieger)                               |
| Profile                        | Profil (das Profil)                               |
| Winniebert, Boop               | Winniebert, anstupsen                             |
| Reduce motion                  | Weniger Bewegung                                  |
| Settings (the cog)             | Einstellungen                                     |
| Winnie settings                | Winnie-Einstellungen                              |
| Advanced settings              | Erweiterte Einstellungen                          |
| Overlay settings               | Overlay-Einstellungen                             |
| Look: Kawaii, Minimal          | Look (der Look): Kawaii, Minimal                  |
| Theme: Light, Dark, System     | Theme (das Theme): Hell, Dunkel, System           |

## Relationships

- An **Owner** has many **Winnies**; a **Winnie** has many **Challenges** (at most 50).
- An **Admin** is an **Owner** too, with Winnies and a **Quota** of their own.
- An **Owner**'s **Quota** covers the **Winnies** and the **Challenges** they create, across all their Winnies, and their **Avatar** uploads.
- A **Winnie** has at most one **Briefing**; each **Challenge** has at most one **Note**.
- A **Winnie** has exactly one **Share Link**, which opens both its **Shared View** and its **Overlay**.
- A **Winnie** is **Complete** exactly when every one of its **Challenges** is **Won**.
- A **Winnie** with Players switched on has at most 12 **Players**; a **Player** stands on the **Bench** or on **Challenges** of that Winnie.
- A **Challenge** points to one **Game**; a **Game** has the **Challenges** of many **Owners**.
- A **Copy** belongs to whoever made it and counts against their **Quota**; the original **Winnie** never changes.
