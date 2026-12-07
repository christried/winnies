import type { Role } from "../constants";

/** An Owner as the admin panel lists them (#586): who they are, since when, and what they hold. Read-only but the role. */
export interface AdminOwner {
  id: string;
  name: string;
  email: string;
  /** When they joined: a Date on the server, an ISO string once it travelled as JSON. */
  createdAt: Date | string;
  /** How many Winnies they have. */
  winnieCount: number;
  /** Their role: `admin` for an Admin (`GLOSSARY.md`). */
  role: Role;
}
