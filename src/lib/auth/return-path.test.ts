import { describe, expect, it } from "vitest";
import { absoluteAuthReturnUrl, safeReturnPath } from "./return-path";

describe("safeReturnPath", () => {
  it("allows application-relative paths", () => {
    expect(safeReturnPath("/studio?order=1", "/studio")).toBe("/studio?order=1");
  });

  it("rejects external and protocol-relative redirects", () => {
    expect(safeReturnPath("https://attacker.example", "/studio")).toBe("/studio");
    expect(safeReturnPath("//attacker.example", "/studio")).toBe("/studio");
  });

  it("keeps the GitHub Pages base path in email login redirects", () => {
    expect(
      absoluteAuthReturnUrl(
        "https://maks1son.github.io",
        "/kreoflow/login",
        "/",
      ),
    ).toBe("https://maks1son.github.io/kreoflow/");
  });

  it("returns to the landing by default", () => {
    expect(safeReturnPath(null)).toBe("/");
  });
});
