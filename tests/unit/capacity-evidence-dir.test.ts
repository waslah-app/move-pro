/**
 * الغرض: CodeQL `js/insecure-temporary-file` #45–#50 — أدلّةُ أداةِ الحملِ
 *   (`deploy/capacity-run/load`) في دليلٍ نملكُه بـ0700 وملفّاتٍ 0600، ولا كتابةَ عبرَ رابطٍ رمزيّ.
 * ينتمي إلى: tests/unit
 */
import { afterEach, describe, expect, test } from "bun:test";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ensurePrivateDir, writePrivateFile } from "../../deploy/capacity-run/load/evidence-dir.ts";

const roots: string[] = [];
function scratch(): string {
  const d = mkdtempSync(join(tmpdir(), "cap-ev-test-"));
  roots.push(d);
  return d;
}
afterEach(() => {
  for (const d of roots.splice(0)) rmSync(d, { recursive: true, force: true });
});
const mode = (p: string) => statSync(p).mode & 0o777;

describe("ensurePrivateDir", () => {
  test("creates run dir and evidence dir as 0700", () => {
    const run = join(scratch(), "run");
    const ev = join(run, "evidence");
    ensurePrivateDir(ev, run);
    expect(mode(run)).toBe(0o700);
    expect(mode(ev)).toBe(0o700);
  });
  test("tightens an existing 0755 run dir and evidence dir", () => {
    const run = join(scratch(), "run");
    const ev = join(run, "evidence");
    mkdirSync(ev, { recursive: true });
    chmodSync(run, 0o755);
    chmodSync(ev, 0o755);
    ensurePrivateDir(ev, run);
    expect(mode(run)).toBe(0o700);
    expect(mode(ev)).toBe(0o700);
  });
  test("refuses a symlinked evidence dir", () => {
    const base = scratch();
    const run = join(base, "run");
    mkdirSync(run, { mode: 0o700 });
    mkdirSync(join(base, "elsewhere"));
    symlinkSync(join(base, "elsewhere"), join(run, "evidence"));
    expect(() => ensurePrivateDir(join(run, "evidence"), run)).toThrow(/symlink/);
  });
  test("refuses a regular file as the evidence dir", () => {
    const run = join(scratch(), "run");
    mkdirSync(run, { mode: 0o700 });
    writeFileSync(join(run, "evidence"), "");
    expect(() => ensurePrivateDir(join(run, "evidence"), run)).toThrow();
  });
  test("refuses a symlinked run dir", () => {
    const base = scratch();
    mkdirSync(join(base, "real", "evidence"), { recursive: true });
    symlinkSync(join(base, "real"), join(base, "run"));
    expect(() => ensurePrivateDir(join(base, "run", "evidence"), join(base, "run"))).toThrow(
      /symlink/,
    );
  });
});

describe("writePrivateFile", () => {
  test("new file is 0600", () => {
    const f = join(scratch(), "a.json");
    writePrivateFile(f, "{}");
    expect(mode(f)).toBe(0o600);
  });
  test("existing 0644 file becomes 0600", () => {
    const f = join(scratch(), "b.json");
    writeFileSync(f, "old", { mode: 0o644 });
    chmodSync(f, 0o644);
    writePrivateFile(f, "new");
    expect(mode(f)).toBe(0o600);
  });
  test("refuses to write through a symlink", () => {
    const d = scratch();
    writeFileSync(join(d, "target"), "keep");
    symlinkSync(join(d, "target"), join(d, "c.json"));
    expect(() => writePrivateFile(join(d, "c.json"), "x")).toThrow(/symlink/);
    expect(Bun.file(join(d, "target")).size).toBe(4);
  });
  test("refuses a dangling symlink and creates no target (O_NOFOLLOW, #72)", () => {
    const d = scratch();
    symlinkSync(join(d, "planted"), join(d, "d.json"));
    expect(() => writePrivateFile(join(d, "d.json"), "x")).toThrow(/symlink/);
    expect(existsSync(join(d, "planted"))).toBe(false);
  });
  test("truncates a longer existing file", () => {
    const d = scratch();
    writeFileSync(join(d, "e.json"), "0123456789");
    writePrivateFile(join(d, "e.json"), "ab");
    expect(readFileSync(join(d, "e.json"), "utf8")).toBe("ab");
  });
});

test("importing lib.ts tightens an existing 0755 RUN_DIR", () => {
  const run = join(scratch(), "run");
  mkdirSync(join(run, "evidence"), { recursive: true });
  chmodSync(run, 0o755);
  chmodSync(join(run, "evidence"), 0o755);
  const lib = resolve(import.meta.dir, "../../deploy/capacity-run/load/lib.ts");
  const r = Bun.spawnSync(
    [process.execPath, "-e", `await import(${JSON.stringify(lib)}); process.exit(0)`],
    {
      env: { ...process.env, RUN_DIR: run },
      timeout: 20_000,
    },
  );
  expect(r.exitCode).toBe(0);
  expect(mode(run)).toBe(0o700);
  expect(mode(join(run, "evidence"))).toBe(0o700);
});
