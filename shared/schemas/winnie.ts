import type { FieldErrorCode } from "../utils/api-error";
import { z } from "zod";
import { MAX_WINNIE_NAME_LENGTH } from "../constants";

const REQUIRED: FieldErrorCode = "name-required";
const TOO_LONG: FieldErrorCode = "name-too-long";

// The API's refusals of a name, shared by create and rename, as codes the client words (spec #483). The Create Winnie
// form refuses these two cases itself (`app/utils/winnie-name.ts`) before a request is sent, so the codes reach only a
// client that skips it.
export const winnieNameSchema = z.string().trim().min(1, REQUIRED).max(MAX_WINNIE_NAME_LENGTH, TOO_LONG);
