import { describe, expect, it } from "vitest";
import {
  APP_THEME_KEY,
  BOOT_CANVAS,
  resolveBootTheme,
  themeBootScript,
} from "@/lib/theme";

describe("theme boot", () => {
  it("uses the stored choice and defaults to dark", () => {
    expect(resolveBootTheme("light")).toBe("light");
    expect(resolveBootTheme("dark")).toBe("dark");
    expect(resolveBootTheme(null)).toBe("dark");
    expect(resolveBootTheme("system")).toBe("dark");
    expect(resolveBootTheme("invalid")).toBe("dark");
  });

  it("sets class, color-scheme and canvas before the first paint", () => {
    const script = themeBootScript();
    expect(script).toContain(APP_THEME_KEY);
    expect(script).toContain("colorScheme");
    expect(script).toContain("backgroundColor");
    expect(script).toContain('classList.add("dark")');
    expect(script).toContain(BOOT_CANVAS.light);
    expect(script).toContain(BOOT_CANVAS.dark);
  });
});
