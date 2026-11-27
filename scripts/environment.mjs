// What the process's environment says about where it runs. It imports nothing. Whatever needs the check imports it from here.

// A cloud container sets this variable.
export const CLOUD_ENV = "CLAUDE_CODE_REMOTE";

/**
 * Whether the process runs in a cloud container, which sets `CLAUDE_CODE_REMOTE`.
 *
 * @param {Record<string, string | undefined>} env the process environment
 * @returns {boolean} true when the variable is a non-empty string
 */
export function isCloudContainer(env) {
  return typeof env[CLOUD_ENV] === "string" && env[CLOUD_ENV] !== "";
}
