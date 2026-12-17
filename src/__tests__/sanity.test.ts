import { describe, expect, it } from "vitest";

describe("Sanity test suite", () => {
  it("confirms vitest test runner is configured and working", () => {
    const applicationName = "Tapy";
    expect(applicationName).toBe("Tapy");
  });
});
