import { afterEach, describe, expect, it, vi } from "vitest";
import { logError } from "./log";

describe("logError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("writes a structured JSON error line with context", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logError(new Error("boom"), { route: "/search" });

    const entry = JSON.parse(spy.mock.calls[0][0] as string);
    expect(entry).toMatchObject({ level: "error", message: "boom", route: "/search" });
    expect(typeof entry.time).toBe("string");
  });

  it("handles non-Error values", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logError("plain string");

    const entry = JSON.parse(spy.mock.calls[0][0] as string);
    expect(entry.message).toBe("plain string");
    expect(entry.stack).toBeUndefined();
  });
});
