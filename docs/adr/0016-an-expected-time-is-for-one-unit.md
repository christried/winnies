# An Expected time is for one Unit

From 2.0.0 a Variant's Expected time is the time of one Unit, not of a whole Challenge. A Unit is one step of a Counter; a Won Challenge without a Counter is one Unit, and one with a Counter is as many as its Counter stood at, Overshoot included. A Time check that Counts divides its time by its Units, and an Admin can correct both in the Time check without changing the Challenge. A Variant is Countable when an Admin marks it so; until then when any of its Challenges whose time counts had a Counter. For a Variant that isn't Countable, a Unit is the whole Challenge, as before.

"Wins" in Mystery Heroes is played with a Target of 1, 2 or 3, and "Stars" in a Mario game with 120: as one Expected time per Variant, these Challenges pulled its median apart. Per Unit, they agree, and the Surprise can stretch a Countable Variant to fit the hours an Owner has: it gives it a Counter with at most as many Units as fit in two hours, and at least one.

Rejected: one Expected time per Variant and Target (most Targets would never have enough counted times); a separate Variant per Target ("2 Wins", "3 Wins": the Catalog would fill with near-duplicates for an Admin to merge).

## Consequences

- This changes ADR-0012's Expected time: still the median of counted times unless an Admin sets it, now of counted times per Unit. A counted time keeps its Units beside its seconds.
- An Admin's own Expected time is per Unit too. Existing ones are read as per Unit without conversion: before 2.0.0's Release only test data has them, and the data of staging and next is wiped after it.
- The Surprise never draws a Challenge whose Expected time is more than two hours by stretching; a Countable Variant whose one Unit takes longer is drawn with a Target of one, or without a Counter.
