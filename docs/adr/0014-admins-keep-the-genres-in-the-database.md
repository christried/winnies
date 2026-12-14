# Admins keep the Genres in the database

Until 2.0's review the Genres were a list in the code, with their English and German names in the message files and the one-line descriptions Winnies sorts by beside the list; the list grew only by a code change. From 2.0.0 the Genres are rows of their own, and an Admin adds, renames, describes and deletes them in the admin panel, under the Catalog's Genres tab. A Genre has an English name, a German name and the description that Winnies sorts by. A Game's Genres point to these rows.

The list is meant to grow as the Catalog does (GLOSSARY: Genre), and each addition so far took a ticket, a PR and a deploy for a few words. An Admin who reviews Games sees first which Genre is missing.

Rejected: keeping the list in the code (every new Genre waits for a deploy); free-text Genres per Game (the Surprise's mix and the "fits no Genre" mark need one shared list).

## Consequences

- A Genre's names live in the database, not the message files, so they are written in both languages when the Genre is made and a Genre is never shown untranslated.
- Deleting a Genre takes it off every Game, an Admin's choice included: the one case where an Admin's Genres change without the Admin choosing them for that Game. A Game left with no Genre is sorted again by Winnies.
- Adding, renaming or describing a Genre changes the list that Winnies sorts against, so Games marked as fitting no Genre are asked again, as they are today when the list changes.
- The migration writes the 19 Genres of the code with their names and descriptions, and points the existing Game Genres to them.
