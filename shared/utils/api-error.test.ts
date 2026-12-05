import { describe, expect, it } from "vitest";
import { API_ERROR_STATUS, FIELD_ERROR_CODES, fieldErrorCode, isApiErrorCode } from "./api-error";

describe("the API's codes", () => {
  it("knows its own codes and nothing else", () => {
    expect(isApiErrorCode("winnie-quota")).toBe(true);
    expect(isApiErrorCode("You can create 10 Winnies per day.")).toBe(false);
    expect(isApiErrorCode("toString")).toBe(false);
    expect(isApiErrorCode(undefined)).toBe(false);
  });

  it("are codes, not sentences", () => {
    for (const code of [
      ...Object.keys(API_ERROR_STATUS),
      ...FIELD_ERROR_CODES,
    ])
      expect(code).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
  });
});

describe("fieldErrorCode", () => {
  it("keeps a known code", () => {
    expect(fieldErrorCode("name-too-long")).toBe("name-too-long");
  });

  it("reads the validation library's own sentence as invalid", () => {
    expect(fieldErrorCode("Invalid input: expected string, received undefined")).toBe("invalid");
    expect(fieldErrorCode(undefined)).toBe("invalid");
  });
});
