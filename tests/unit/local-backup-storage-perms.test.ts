/**
 * الغرض: محوّلُ التخزينِ المحلّيِّ للنسخ (CodeQL js/insecure-temporary-file، التنبيه #52) يُنشئُ دليلَه بـ0700،
 *   ويكتبُ النسخةَ بـ0600 عبرَ ملفٍّ جزئيٍّ جديدٍ ثمّ rename، ويرفضُ دليلاً هو رابطٌ رمزيّ، ولا يكتبُ عبرَ رابطٍ
 *   رمزيٍّ مزروعٍ باسمِ النسخة، ولا يُظهِرُ الملفّاتِ الجزئيّةَ في list.
 * الحالة: اختبار فعلي على نظام الملفّات (دليلٌ مؤقّتٌ لكلِّ حالة).
 * ينتمي إلى: tests/unit
 */

import { afterEach, describe, expect, test } from "bun:test";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalBackupStorage } from "../../packages/infrastructure/backup/local-storage-adapter.ts";

const roots: string[] = [];
function root(): string {
  const r = mkdtempSync(join(tmpdir(), "local-backup-"));
  roots.push(r);
  return r;
}
afterEach(() => {
  for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true });
});
const bytes = new TextEncoder().encode("dump");

describe("local backup storage — permissions (CodeQL #52)", () => {
  test("creates the directory 0700 and the file 0600", async () => {
    const dir = join(root(), "backups");
    const r = await createLocalBackupStorage({ directory: dir }).upload("a.dump", bytes);
    expect(r.ok).toBe(true);
    expect(statSync(dir).mode & 0o777).toBe(0o700);
    expect(statSync(join(dir, "a.dump")).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(["a.dump"]);
  });

  test("119-L1: an existing 0755 directory is tightened to 0700 before writing", async () => {
    const dir = join(root(), "old");
    mkdirSync(dir, { mode: 0o755 });
    chmodSync(dir, 0o755);
    expect((await createLocalBackupStorage({ directory: dir }).upload("a.dump", bytes)).ok).toBe(
      true,
    );
    expect(statSync(dir).mode & 0o777).toBe(0o700);
    expect(statSync(join(dir, "a.dump")).mode & 0o777).toBe(0o600);
  });

  test("re-upload of the same name replaces the content (no wx failure)", async () => {
    const dir = join(root(), "b");
    const s = createLocalBackupStorage({ directory: dir });
    expect((await s.upload("a.dump", bytes)).ok).toBe(true);
    expect((await s.upload("a.dump", new TextEncoder().encode("v2"))).ok).toBe(true);
    expect(readFileSync(join(dir, "a.dump"), "utf8")).toBe("v2");
    expect(readdirSync(dir)).toEqual(["a.dump"]);
  });

  test("a symlink planted at the backup name is replaced, its target untouched", async () => {
    const r = root();
    const dir = join(r, "b");
    mkdirSync(dir, { mode: 0o700 });
    const victim = join(r, "victim");
    writeFileSync(victim, "keep");
    symlinkSync(victim, join(dir, "a.dump"));
    expect((await createLocalBackupStorage({ directory: dir }).upload("a.dump", bytes)).ok).toBe(
      true,
    );
    expect(readFileSync(victim, "utf8")).toBe("keep");
    expect(lstatSync(join(dir, "a.dump")).isSymbolicLink()).toBe(false);
  });

  test("a directory that is a symlink is refused, nothing written", async () => {
    const r = root();
    const real = join(r, "real");
    mkdirSync(real);
    symlinkSync(real, join(r, "link"));
    const s = createLocalBackupStorage({ directory: join(r, "link") });
    const up = await s.upload("a.dump", bytes);
    expect(up.ok).toBe(false);
    expect(readdirSync(real)).toEqual([]);
    expect((await s.list()).ok).toBe(false);
  });

  test("partial files from an interrupted upload are not listed", async () => {
    const dir = join(root(), "b");
    const s = createLocalBackupStorage({ directory: dir });
    expect((await s.upload("a.dump", bytes)).ok).toBe(true);
    writeFileSync(join(dir, ".b.dump.0f8fad5b-d9cb-469f-a165-70867728950e.partial"), "x");
    const l = await s.list();
    expect(l.ok).toBe(true);
    if (l.ok) expect(l.value.map((f) => f.name)).toEqual(["a.dump"]);
  });
});
