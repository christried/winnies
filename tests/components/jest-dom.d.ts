// The element matchers are jest-dom's (support/setup.ts), and so are their types. Vitest's browser mode declares its own of
// the same names, and its `toHaveTextContent` takes no pattern: jest-dom's signature is declared here over it.
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";

declare module "vitest" {
  interface Assertion<R, T> {
    toHaveTextContent: TestingLibraryMatchers<R, T>["toHaveTextContent"];
  }
}
