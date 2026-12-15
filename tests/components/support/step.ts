// A story's play function named its parts with `step`; a component test keeps the names (#810). Vitest has no steps, so
// this one runs the part and, when it fails, puts the step's name in front of the failure.

/**
 * Runs one named part of a test.
 *
 * @param name what the part checks, as the story's step named it
 * @param run the part
 * @returns when the part has run
 */
export async function step(name: string, run: () => unknown): Promise<void> {
  try {
    await run();
  }
  catch (error) {
    if (error instanceof Error)
      error.message = `${name}: ${error.message}`;
    throw error;
  }
}
