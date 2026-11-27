/** User-facing CLI failure with a clean message (no stack trace). */
export class CliError extends Error {
  override readonly name = "CliError";
}
