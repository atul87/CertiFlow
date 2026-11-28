import { test, expect } from "@playwright/test";
import { isCrossSiteApi } from "../../src/lib/api/client";

test.describe("Unit: Cross-site API & BFF Proxy Routing", () => {
  test("treats localhost and 127.0.0.1 API origins as same-site", () => {
    expect(isCrossSiteApi("http://localhost:8000", "localhost")).toBe(false);
    expect(isCrossSiteApi("http://127.0.0.1:8000", "127.0.0.1")).toBe(false);
    expect(isCrossSiteApi("http://localhost:8000", "127.0.0.1")).toBe(false);
    expect(isCrossSiteApi("http://127.0.0.1:8000", "localhost")).toBe(false);
  });

  test("routes cross-site production origins through same-origin proxy", () => {
    expect(
      isCrossSiteApi("https://certiflow-api.onrender.com", "certiflow-henna.vercel.app")
    ).toBe(true);
    expect(
      isCrossSiteApi("https://certiflow-api.onrender.com", "certiflow-preview.vercel.app")
    ).toBe(true);
  });

  test("treats matching custom production domain as same-site", () => {
    expect(
      isCrossSiteApi("https://certiflow.example.com", "certiflow.example.com")
    ).toBe(false);
  });
});
