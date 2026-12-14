import { pgEnum } from "drizzle-orm/pg-core";
import { REVIEWS } from "../../../shared/constants";

// An Admin's Review of a Game (spec #654, #702) and of a Variant (#703). A module of its own: both tables use it,
// and the Game's module and the Variant's import each other.
export const review = pgEnum("review", REVIEWS);
