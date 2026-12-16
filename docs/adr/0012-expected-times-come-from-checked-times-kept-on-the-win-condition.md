# Expected times come from checked times, kept on the Win Condition

From 2.1 the Catalog knows each Win Condition played in a Game as a record of its own, none included, and Admins review Games and Win Conditions, not Challenges: approved, rejected, their names fixed, variants merged. A Win Condition's Expected time is the median of the times of its Won Challenges that an Admin let count, one Time check per Won Challenge, unless an Admin sets it by hand. A time that counts is kept on the Win Condition as a bare number, with no Owner and no Challenge, so it outlives the Challenge it came from.

A Win Condition needs a record because "Elden Ring" and "Elden Ring, no hits" take very different times, and an Admin's decisions and the counted times have to outlive the Challenges that brought them, as a Game's do (ADR 0011). Every time is checked by a person because a forgotten Challenge Timer, a test click or a joke would otherwise make a Winnie built from Expected times (#655) promise an evening that lasts a week; the median holds when one such time slips through anyway.

Rejected: reviewing each Challenge (the same Win Condition played a thousand times would be reviewed a thousand times); an Expected time from every Won Challenge without a check; computing it live from the Challenges that exist (each deleted Winnie would take an Admin's work with it).

## Consequences

- This supersedes ADR 0011's sentence that a Win Condition gets no record. The Challenge still keeps its own text; an Admin's fix of a Win Condition's name changes the record, never a Challenge.
- A Won Challenge with no time, or whose Game or Win Condition is Rejected, gets no Time check. Won again with another time, or moved to another Win Condition, it is checked again and its counted time is replaced.
- Merging two Games or two Win Conditions keeps the one merged into, with its name, Review and own Expected time, joins the counted times, and points the other's key to it, so what is typed later as either lands there.
- 2.1 starts with every Game and Win Condition Unreviewed and every Won Challenge with a time waiting for its Time check.
