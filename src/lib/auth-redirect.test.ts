import { describe, expect, it } from "vitest";

import { safeRedirect } from "./auth-redirect";

describe("where people go after signing in", () => {
  it("returns them to the page they were trying to open", () => {
    expect(safeRedirect("/app/library")).toBe("/app/library");
  });

  it("never sends them to another website", () => {
    expect(safeRedirect("https://evil.example")).toBe("/app");
    expect(safeRedirect("//evil.example")).toBe("/app");
    expect(safeRedirect("/a/..//evil.example")).toBe("/app");
    expect(safeRedirect("/auth")).toBe("/app");
    expect(safeRedirect("/reset-password")).toBe("/app");
  });

  it("falls back to a new chat when nothing was given", () => {
    expect(safeRedirect(undefined)).toBe("/app");
  });
});
