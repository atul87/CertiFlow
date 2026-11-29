import { test, expect } from "@playwright/test";
import { parseUtcDate, formatRelativeTime, formatShortDate } from "../../src/lib/date";

test.describe("Unit: UTC Date Parsing and Formatting", () => {
  test("parses naive ISO timestamps as UTC without local timezone skew", () => {
    const withZ = parseUtcDate("2026-11-28T10:30:00Z");
    const naiveIso = parseUtcDate("2026-11-28T10:30:00");
    const naiveSpace = parseUtcDate("2026-11-28 10:30:00");

    expect(withZ).not.toBeNull();
    expect(naiveIso?.getTime()).toBe(withZ?.getTime());
    expect(naiveSpace?.getTime()).toBe(withZ?.getTime());
  });

  test("handles empty or invalid values safely", () => {
    expect(parseUtcDate(null)).toBeNull();
    expect(parseUtcDate("")).toBeNull();
    expect(parseUtcDate("not-a-date")).toBeNull();
    expect(formatRelativeTime(undefined)).toBe("—");
    expect(formatShortDate(null)).toBe("—");
  });

  test("formats recent UTC timestamps as just now or minutes ago", () => {
    const thirtySecondsAgo = new Date(Date.now() - 30_000).toISOString().replace("Z", "");
    expect(formatRelativeTime(thirtySecondsAgo)).toBe("just now");

    const fiveMinutesAgo = new Date(Date.now() - 5 * 60_000).toISOString().replace("Z", "");
    expect(formatRelativeTime(fiveMinutesAgo)).toBe("5m ago");
  });

  test("formats date-only ISO strings without off-by-one timezone shifts", () => {
    expect(formatShortDate("2026-11-28")).toBe("Nov 28, 2026");
  });
});
