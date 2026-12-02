import { z } from "zod";
import { MAX_WINNIE_NAME_LENGTH } from "../constants";

// The API's wording, shared by create and rename. The Create Winnie form words its own refusals (`app/utils/winnie-name.ts`)
// before a request is sent, so these reach only a client that skips it.
export const winnieNameSchema = z.string().trim().min(1, "Name is required").max(MAX_WINNIE_NAME_LENGTH, "Name is too long");
