import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_VERSION, formatBuildStamp } from "./buildInfo";

const read = (file: string) => readFileSync(file, "utf8");

describe("app version", () => {
  const { version } = JSON.parse(read("package.json")) as { version: string };

  it("comes from package.json and leads the build stamp", () => {
    expect(APP_VERSION).toBe(version);
    expect(formatBuildStamp().startsWith(`v${version} · `)).toBe(true);
  });

  it("matches package-lock.json and the technical spec", () => {
    const lock = JSON.parse(read("package-lock.json")) as { version: string; packages: Record<string, { version: string }> };
    expect(lock.version).toBe(version);
    expect(lock.packages[""].version).toBe(version);
    expect(read("docs/DrumTrainer-Especificacao-Tecnica.md")).toContain(`(\`drumtrainer\` · v${version})`);
  });
});
