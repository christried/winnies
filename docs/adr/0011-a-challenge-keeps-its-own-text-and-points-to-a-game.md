# A Challenge keeps its own text and points to a Game

From 2.0 every Challenge points to a Game, the one record that all Challenges whose game reads the same share across all Owners, and the Catalog suggests Games and their Win Conditions from them. The Challenge still keeps the game its Owner typed, word for word; the Game has a name of its own, the spelling most of its Challenges use. Two texts are the same Game when they differ only in case, spaces, accents and punctuation ("pokemon" and "Pokémon"); real variants ("CS2" and "Counter-Strike 2") stay two Games until Admins merge them. A Win Condition stays text on its Challenge and gets no record. (Superseded in part by ADR 0012: from 2.1 the Catalog knows each Win Condition of a Game as a record; the Challenge keeps its text.)

What an Owner typed is shown on their Workspace, their Shared View and their Overlay, on stream. If the Challenge showed the Game's name instead, a change of that name (a new majority spelling, or an Admin's fix in 2.x) would rewrite Winnies on other people's streams without them doing anything. With the text kept, the Game decides only what is suggested and counted. The Game is a record, not a grouping computed on the fly, because what Admins add to it later (approval, an expected time, genres, merges) has to outlive the Challenges that brought it.

Rejected: the Challenge shows the Game's name (others' Winnies change under them); no record, only grouping by text (nothing for 2.x's review to attach to, and no way to merge variants); a record for every Win Condition (that is 2.x's question, #654, and nothing in 2.0 needs one).

## Consequences

- Creating a Challenge and changing its game's text point it to the matching Game, made new if none matches. A copy's Challenges point to the same Games.
- A Game with no Challenges left stays, but is not suggested: relevance counts existing Challenges only.
- The 2.0 migration points every existing Challenge to a Game by the same rule; no Challenge's text changes.
- An Admin's spelling fix in 2.x changes the Game, not anyone's Challenge, unless #654 decides otherwise.
