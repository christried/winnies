import { z } from "zod";
import { MAX_TARGET, MIN_TARGET } from "../constants";

const TARGET_MESSAGE = `Use a whole number from ${MIN_TARGET} to ${MAX_TARGET}.`;

/**
 * A Counter's Target: a whole number from 1 to 9999. Every way of refusing one gives the same message.
 */
export const targetSchema = z.number(TARGET_MESSAGE)
  .int(TARGET_MESSAGE)
  .min(MIN_TARGET, TARGET_MESSAGE)
  .max(MAX_TARGET, TARGET_MESSAGE);
