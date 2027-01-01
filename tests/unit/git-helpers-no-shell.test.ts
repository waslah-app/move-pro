/**
 * CodeQL `js/indirect-command-line-injection` #63 (`scripts/check-roadmap.mjs`) and
 * #64 (`scripts/check-state-sync.ts`): both ran git as `execSync(\`git ${args.join(" ")}\`)`,
 * so `BASE_SHA` from the environment reached a shell. A ref carrying `;touch <file>`
 * ran a second command. Each script is run in a throw-away repository with that ref,
 * and the marker must never appear.
 */
import { describe, expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dir, "../..");

function repo(): string {
  const dir = mkdtempSync(join(tmpdir(), "git-no-shell-"));
  const g = (...a: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@example.invalid",
        "-c",
        "commit.gpgsign=false",
        ...a,
      ],
      { cwd: dir, stdio: "ignore" },
    );
  g("init", "-q", "-b", "main");
  writeFileSync(join(dir, "ROADMAP.md"), "r\n");
  g("add", "-A");
  g("commit", "-qm", "base");
  return dir;
}

for (const script of ["scripts/check-roadmap.mjs", "scripts/check-state-sync.ts"]) {
  describe(`${script} runs git without a shell`, () => {
    test("BASE_SHA with shell syntax is never executed", () => {
      const cwd = repo();
      const marker = join(cwd, "injected");
      const env = { ...process.env, BASE_SHA: `HEAD;touch ${marker};#`, HEAD_SHA: "HEAD" };
      spawnSync(process.execPath, ["run", join(root, script)], { cwd, env, encoding: "utf8" });
      expect(existsSync(marker)).toBe(false);
    });
  });
}
