/**
 * CodeQL `js/insecure-temporary-file` #53: `scripts/emit-run-manifest.ts` wrote its
 * manifest with `writeFileSync` to a guessable /tmp path. It followed a symlink
 * planted there (overwriting the link's target) and left the file 0644.
 */
import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
  lstatSync,
  mkdtempSync,
  readFileSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = join(import.meta.dir, "../../scripts/emit-run-manifest.ts");

function emit(output: string) {
  const env: Record<string, string | undefined> = {
    ...process.env,
    JOB_NAME: "codeql-53",
    CI_VERDICT: "success",
  };
  delete env.TEST_DATABASE_URL;
  delete env.REDIS_URL;
  return spawnSync(process.execPath, ["run", script, output], { encoding: "utf8", env });
}

describe("emit-run-manifest writes privately (CodeQL #53)", () => {
  test("a symlink at the output path is refused and its target is untouched", () => {
    const dir = mkdtempSync(join(tmpdir(), "codeql-53-"));
    const victim = join(dir, "victim.txt");
    writeFileSync(victim, "original\n");
    const out = join(dir, "run-manifest.json");
    symlinkSync(victim, out);
    const r = emit(out);
    expect(r.status).not.toBe(0);
    expect(`${r.stdout}${r.stderr}`).toContain("run manifest path is a symlink");
    expect(readFileSync(victim, "utf8")).toBe("original\n");
    expect(lstatSync(out).isSymbolicLink()).toBe(true);
  });

  test("a fresh manifest is written 0600 and parses", () => {
    const dir = mkdtempSync(join(tmpdir(), "codeql-53-"));
    const out = join(dir, "run-manifest.json");
    const r = emit(out);
    expect(r.status).toBe(0);
    expect(statSync(out).mode & 0o777).toBe(0o600);
    expect(JSON.parse(readFileSync(out, "utf8")).job).toBe("codeql-53");
  });
});
