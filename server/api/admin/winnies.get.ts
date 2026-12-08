import { findAllWinnies } from "../../db/queries/admin";

// The admin panel's list (#584): every Winnie of every Owner.
export default defineAdminEventHandler(() => findAllWinnies());
