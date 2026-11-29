import { test, expect } from "@playwright/test";
import { hydrateResult } from "../../src/components/ui/command-palette";

test.describe("Unit: Command Palette Recent Hydration", () => {
  test("restores missing icon components when JSON.parse strips functions", () => {
    const known = hydrateResult({
      id: "page-dashboard",
      type: "page",
      title: "Dashboard",
      href: "/app",
    });
    expect(known).not.toBeNull();
    expect(known?.icon).toBeDefined();
    expect(["function", "object"]).toContain(typeof known?.icon);

    const customWithoutIcon = hydrateResult({
      id: "custom-cert-1",
      type: "certificate",
      title: "Atul Kumar",
      href: "/app/certificates/1",
    });
    expect(customWithoutIcon).not.toBeNull();
    expect(customWithoutIcon?.icon).toBeDefined();
    expect(["function", "object"]).toContain(typeof customWithoutIcon?.icon);
  });

  test("ignores malformed entries safely", () => {
    expect(hydrateResult(null)).toBeNull();
    expect(hydrateResult("invalid")).toBeNull();
    expect(hydrateResult({ id: "missing-title" })).toBeNull();
  });
});
