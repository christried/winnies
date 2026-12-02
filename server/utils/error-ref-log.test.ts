import { createError } from "h3";
import { describe, expect, it, vi } from "vitest";
import { errorRefOf } from "~~/shared/utils/error-ref";
import { refServerError } from "./error-ref-log";

describe("refServerError", () => {
  it("logs a server error with a new ref and its path, and hands the ref to the error page", () => {
    const log = vi.fn();
    const error = createError({ statusCode: 500, statusMessage: "Server Error" });

    const ref = refServerError(error, "/changelog", log);

    expect(ref).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(log).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith(`[error ref ${ref}] /changelog`, error);
    expect(errorRefOf(error.data)).toBe(ref);
  });

  it("logs the path without its query, which may carry what is not ours to log", () => {
    const log = vi.fn();

    const ref = refServerError(createError({ statusCode: 503 }), "/?error=access_denied&name=someone", log);

    expect(log.mock.calls[0]![0]).toBe(`[error ref ${ref}] /`);
  });

  it("keeps what the error's data already held", () => {
    const error = createError({
      statusCode: 500,
      data: { reason: "x" },
    });

    refServerError(error, "/", vi.fn());

    expect(error.data).toMatchObject({ reason: "x" });
  });

  it("leaves an error below 500 alone: a 404 gets no ref and no log line", () => {
    const log = vi.fn();
    const error = createError({ statusCode: 404 });

    expect(refServerError(error, "/nope", log)).toBeNull();
    expect(log).not.toHaveBeenCalled();
    expect(error.data).toBeUndefined();
  });

  it("gives an unexpected error its ref without showing its own message on the page", () => {
    const log = vi.fn();
    const error = createError(new Error("connection to db.internal refused"));
    // As h3 hands over an error the code did not throw on purpose.
    error.unhandled = true;

    const ref = refServerError(error, "/", log);

    expect(log).toHaveBeenCalledWith(`[error ref ${ref}] /`, expect.objectContaining({ message: "connection to db.internal refused" }));
    expect(errorRefOf(error.data)).toBe(ref);
    expect(error.message).toBe("Server Error");
  });
});
