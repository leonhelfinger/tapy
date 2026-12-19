import { describe, expect, it } from "vitest";
import {
  formatResultForClipboard,
  insertLineReference,
} from "@/lib/result-actions";

describe("Sprint 1 — result click actions", () => {
  it("copies a machine-readable number instead of the locale-formatted string", () => {
    expect(
      formatResultForClipboard({
        formattedResult: "1.234,56",
        numericalValue: 1234.56,
      })
    ).toBe("1234.56");
    expect(
      formatResultForClipboard({
        formattedResult: "1.234,56 USD",
        numericalValue: 1234.56,
        currencyCode: "USD",
      })
    ).toBe("1234.56 USD");
  });

  it("normalises negative zero", () => {
    expect(
      formatResultForClipboard({ formattedResult: "0", numericalValue: -0 })
    ).toBe("0");
  });

  it("inserts a line reference at the selection and returns the new cursor", () => {
    expect(insertLineReference("a\nb", 0, 0, 2)).toEqual({
      nextContent: "line 2a\nb",
      cursor: 6,
    });
    expect(insertLineReference("hello world", 6, 11, 1)).toEqual({
      nextContent: "hello line 1",
      cursor: 12,
    });
  });
});
