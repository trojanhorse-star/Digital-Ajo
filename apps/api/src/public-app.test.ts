import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Digital Ajo customer app", () => {
  it("contains a syntactically valid browser script", () => {
    const html = readFileSync(resolve(process.cwd(), "apps/api/public/app.html"), "utf8");
    const match = html.match(/<script>([\s\S]*?)<\/script>/);
    const script = match?.[1] ?? "";
    expect(script.length).toBeGreaterThan(0);
    expect(() => new Function(script)).not.toThrow();
  });

  it("sends bearer tokens and uses the protected dashboard API", () => {
    const html = readFileSync(resolve(process.cwd(), "apps/api/public/app.html"), "utf8");
    expect(html).toContain("authorization:'Bearer '+token");
    expect(html).toContain("api('/v1/dashboard')");
    expect(html).toContain("digitalAjoToken");
  });
});
