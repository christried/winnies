import type { FieldErrorCode } from "../utils/api-error";
import { z } from "zod";
import { MAX_LIVES, MAX_WINNIE_NAME_LENGTH, MIN_LIVES } from "../constants";

const REQUIRED: FieldErrorCode = "name-required";
const TOO_LONG: FieldErrorCode = "name-too-long";

// The API's refusals of a name, shared by create and rename, as codes the client words (spec #483). The Create Winnie
// form refuses these two cases itself (`app/utils/winnie-name.ts`) before a request is sent, so the codes reach only a
// client that skips it.
export const winnieNameSchema = z.string().trim().min(1, REQUIRED).max(MAX_WINNIE_NAME_LENGTH, TOO_LONG);

const LIVES_OUT_OF_RANGE: FieldErrorCode = "lives-out-of-range";

// A Gauntlet's Lives (spec #698): a whole number from 1 to 99, as the Lives field takes it. The floor of a Run under way
// is the server's to check against the Run (`livesFloor`), never the schema's.
export const livesSchema = z.number(LIVES_OUT_OF_RANGE)
  .int(LIVES_OUT_OF_RANGE)
  .min(MIN_LIVES, LIVES_OUT_OF_RANGE)
  .max(MAX_LIVES, LIVES_OUT_OF_RANGE);
