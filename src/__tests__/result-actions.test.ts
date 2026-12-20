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
      nextContent: "line 2 a\nb",
      cursor: 7,
    });
    expect(insertLineReference("hello world", 6, 11, 1)).toEqual({
      nextContent: "hello line 1",
      cursor: 12,
    });
  });

  it("keeps a separating space before an existing digit or identifier", () => {
    expect(insertLineReference("10\n20", 0, 0, 2)).toEqual({
      nextContent: "line 2 10\n20",
      cursor: 7,
    });
    expect(insertLineReference("tax = 10", 0, 0, 1)).toEqual({
      nextContent: "line 1 tax = 10",
      cursor: 7,
    });
    expect(insertLineReference("total", 5, 5, 1)).toEqual({
      nextContent: "total line 1",
      cursor: 12,
    });
    expect(insertLineReference("10 + 20", 2, 2, 1)).toEqual({
      nextContent: "10 line 1 + 20",
      cursor: 9,
    });
  });
});
