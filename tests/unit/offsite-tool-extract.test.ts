/**
 * الغرض: `offsite-tool.py extract` يفحصُ كلَّ عضوٍ بنفسِه قبلَ الفكِّ، فلا يكتبُ شيئاً خارجَ الهدفِ
 *   ولا داخلَه متى وُجِدَ عضوٌ مرفوضٌ — حتّى لو لم يسبقْه `check-tar` (CodeQL `py/tarslip`، التنبيه #5).
 *   ويُختبَرُ المساران: مرشّحُ `data` (بايثون ≥ 3.12 أو ما رُقِّعَ) والفكُّ اليدويُّ حينَ يغيبُ المرشّح.
 * الحالة: اختبار فعلي — يُشغِّلُ الأداةَ الحقيقيّةَ بـpython3 على أرشيفاتٍ مُصنَّعة.
 * ينتمي إلى: tests/unit
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const TOOL = join(import.meta.dir, "../../deploy/casaos/offsite-tool.py");
const TS = "20000101T000000Z";
let dir = "";

const BUILD = `
import io, os, sys, tarfile
d, ts = sys.argv[1], sys.argv[2]
good = ["waslah-%s.dump" % ts, "waslah-%s.dump.sha256" % ts, "config-%s.tgz" % ts, "MANIFEST.sha256"]
def mk(name, extra):
    with tarfile.open(os.path.join(d, name), "w") as t:
        for n in good:
            ti = tarfile.TarInfo(n); ti.size = len(n); t.addfile(ti, io.BytesIO(n.encode()))
        for m in extra:
            if isinstance(m, str):
                ti = tarfile.TarInfo(m); ti.size = 1; t.addfile(ti, io.BytesIO(b"x"))
            else:
                t.addfile(m, io.BytesIO(b"x" * m.size) if m.isreg() else None)
def ti(name, kind, link=""):
    m = tarfile.TarInfo(name); m.type = kind; m.linkname = link; return m
mk("good.tar", [])
mk("traversal.tar", ["../evil"])
mk("deep.tar", ["a/../../evil"])
mk("absolute.tar", [os.path.join(d, "abs-evil")])
mk("subdir.tar", ["sub/x"])
mk("symlink.tar", [ti("link", tarfile.SYMTYPE, "/etc/shadow")])
mk("hardlink.tar", [ti("hard", tarfile.LNKTYPE, "waslah-%s.dump" % ts)])
mk("fifo.tar", [ti("fifo", tarfile.FIFOTYPE)])
su = tarfile.TarInfo("suid"); su.size = 1; su.mode = 0o4755
mk("setuid.tar", [su])
`;

/** يُشغِّلُ الأداةَ؛ `noFilter` يحذفُ tarfile.data_filter ليُختبَرَ مسارُ الفكِّ اليدويّ. */
function extract(archive: string, dest: string, noFilter = false) {
  const code = noFilter
    ? "import runpy,sys,tarfile\nif hasattr(tarfile,'data_filter'): del tarfile.data_filter\nsys.argv=sys.argv[1:]\nrunpy.run_path(sys.argv[0],run_name='__main__')"
    : "import runpy,sys\nsys.argv=sys.argv[1:]\nrunpy.run_path(sys.argv[0],run_name='__main__')";
  const r = Bun.spawnSync(["python3", "-c", code, TOOL, "extract", join(dir, archive), dest]);
  return { rc: r.exitCode, err: r.stderr.toString() };
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "offsite-extract-"));
  const r = Bun.spawnSync(["python3", "-c", BUILD, dir, TS]);
  if (r.exitCode !== 0) throw new Error(r.stderr.toString());
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const BAD = ["traversal", "deep", "absolute", "subdir", "symlink", "hardlink", "fifo", "setuid"];

for (const noFilter of [false, true]) {
  describe(noFilter ? "الفكُّ اليدويّ (بلا data_filter)" : "مرشّحُ data", () => {
    const tag = noFilter ? "manual" : "filter";

    test("أرشيفٌ سليمٌ يُفكُّ كاملاً بمحتواه", () => {
      const dest = join(dir, `ok-${tag}`);
      mkdirSync(dest);
      const r = extract("good.tar", dest, noFilter);
      expect(r).toEqual({ rc: 0, err: "" });
      expect(readdirSync(dest).sort()).toEqual(
        [
          "MANIFEST.sha256",
          `config-${TS}.tgz`,
          `waslah-${TS}.dump`,
          `waslah-${TS}.dump.sha256`,
        ].sort(),
      );
      expect(readFileSync(join(dest, `waslah-${TS}.dump`), "utf8")).toBe(`waslah-${TS}.dump`);
    });

    for (const bad of BAD) {
      test(`${bad}: يُرفَضُ ولا يُكتَبُ شيء`, () => {
        const dest = join(dir, `${bad}-${tag}`, "x");
        mkdirSync(dest, { recursive: true });
        const r = extract(`${bad}.tar`, dest, noFilter);
        expect(r.rc).toBe(1);
        expect(r.err).toContain("extract-reject member_not_allowed");
        expect(readdirSync(dest)).toEqual([]);
        expect(existsSync(join(dir, `${bad}-${tag}`, "evil"))).toBe(false);
        expect(existsSync(join(dir, "abs-evil"))).toBe(false);
      });
    }
  });
}
