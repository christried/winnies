import type { FieldErrorCode } from "../utils/api-error";
import { z } from "zod";
import { MAX_NOTE_LENGTH, MAX_TARGET, MIN_TARGET } from "../constants";

const TARGET_MESSAGE: FieldErrorCode = "target-out-of-range";
const NOTE_TOO_LONG: FieldErrorCode = "note-too-long";

/**
 * A Counter's Target: a whole number from 1 to 9999. Every way of refusing one gives the same code, which the
 * client words (`fieldErrorMessage`).
 */
export const targetSchema = z.number(TARGET_MESSAGE)
  .int(TARGET_MESSAGE)
  .min(MIN_TARGET, TARGET_MESSAGE)
  .max(MAX_TARGET, TARGET_MESSAGE);

/**
 * A Challenge's Note (#581): plain text of at most 200 characters once the blanks around it are dropped. Line breaks
 * inside it stay. A note of only blanks, like null, is no note and comes out as null, so clearing the field removes it.
 */
export const noteSchema = z.string()
  .trim()
  .max(MAX_NOTE_LENGTH, NOTE_TOO_LONG)
  .nullable()
  .transform(note => note || null);
