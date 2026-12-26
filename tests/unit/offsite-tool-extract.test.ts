/**
 * الغرض: `offsite-tool.py extract` يفحصُ كلَّ عضوٍ بنفسِه قبلَ الفكِّ، فلا يكتبُ شيئاً خارجَ الهدفِ
 *   ولا داخلَه متى وُجِدَ عضوٌ مرفوضٌ — حتّى لو لم يسبقْه `check-tar` (CodeQL `py/tarslip`، التنبيه #5).
 *   ويُختبَرُ المساران: مرشّحُ `data` (بايثون ≥ 3.12 أو ما رُقِّعَ) والفكُّ اليدويُّ حينَ يغيبُ المرشّح.
 * الحالة: اختبار فعلي — يُشغِّلُ الأداةَ الحقيقيّةَ بـpython3 على أرشيفاتٍ مُصنَّعة.
 * ينتمي إلى: tests/unit
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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
mk("duplicate.tar", ["waslah-%s.dump" % ts])
# 117-L2: last member declares more bytes than the archive holds -> failure after earlier members were written.
mk("truncated.tar", [])
with tarfile.open(os.path.join(d, "truncated.tar"), "a") as t:
    big = tarfile.TarInfo("waslah-%s.rowstats" % ts); big.size = 1 << 16; t.addfile(big, io.BytesIO(b"r" * big.size))
with open(os.path.join(d, "truncated.tar"), "r+b") as f:
    f.seek(0, 2); f.truncate(f.tell() - (1 << 15) - 1024)
`;

/** يُشغِّلُ الأداةَ؛ `noFilter` يحذفُ tarfile.data_filter ليُختبَرَ مسارُ الفكِّ اليدويّ. */
function extract(archive: string, dest: string, noFilter = false, failRenameAt = 0) {
  const inject = failRenameAt
    ? `import os\n_r=os.rename\n_n=[0]\ndef _f(a,b):\n    _n[0]+=1\n    if _n[0]==${failRenameAt}: raise OSError('injected')\n    return _r(a,b)\nos.rename=_f\n`
    : "";
  const code =
    inject +
    (noFilter
      ? "import runpy,sys,tarfile\nif hasattr(tarfile,'data_filter'): del tarfile.data_filter\nsys.argv=sys.argv[1:]\nrunpy.run_path(sys.argv[0],run_name='__main__')"
      : "import runpy,sys\nsys.argv=sys.argv[1:]\nrunpy.run_path(sys.argv[0],run_name='__main__')");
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
const PRE = [
  "MANIFEST.sha256",
  `config-${TS}.tgz`,
  `waslah-${TS}.dump`,
  `waslah-${TS}.dump.sha256`,
];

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

    test("هدفٌ غيرُ موجودٍ يُنشأُ ثمّ يُفكُّ فيه (كالسلوكِ السابق؛ offsite-restore-drill.sh وtest 12)", () => {
      const dest = join(dir, `new-${tag}`, "x");
      mkdirSync(join(dir, `new-${tag}`));
      const r = extract("good.tar", dest, noFilter);
      expect(r).toEqual({ rc: 0, err: "" });
      expect(readdirSync(dest).sort()).toEqual([...PRE].sort());
    });

    test("هدفٌ موجودٌ وليس دليلاً ⇒ رفضٌ dest_not_dir ولا يُمَسّ", () => {
      const dest = join(dir, `file-${tag}`);
      writeFileSync(dest, "keep");
      const r = extract("good.tar", dest, noFilter);
      expect(r.rc).toBe(1);
      expect(r.err).toContain("extract-reject dest_not_dir");
      expect(readFileSync(dest, "utf8")).toBe("keep");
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

    test("117-L1: اسمٌ مكرَّرٌ داخلَ الأرشيف ⇒ خروجٌ 1 ولا ملفّات", () => {
      const dest = join(dir, `dup-${tag}`);
      mkdirSync(dest);
      const r = extract("duplicate.tar", dest, noFilter);
      expect(r.rc).toBe(1);
      expect(r.err).toContain("extract-reject duplicate_member");
      expect(readdirSync(dest)).toEqual([]);
    });

    test("117-L2: فشلٌ في منتصفِ الفكِّ (عضوٌ مبتور) ⇒ خروجٌ 1 ولا ملفّاتٌ جزئيّة ولا دليلٌ مؤقّت", () => {
      const dest = join(dir, `trunc-${tag}`);
      mkdirSync(dest);
      const r = extract("truncated.tar", dest, noFilter);
      expect(r.rc).toBe(1);
      expect(r.err).toContain("extract-reject");
      expect(r.err).not.toContain("Traceback");
      expect(readdirSync(dest)).toEqual([]);
    });

    for (const at of [1, 2, 4]) {
      test(`117-L2: فشلُ النقلِ الذرّيِّ عندَ الملفّ ${at}/4 ⇒ تراجعٌ كاملٌ ولا ملفّاتٌ ولا دليلٌ مؤقّت`, () => {
        const dest = join(dir, `rb-${tag}-${at}`);
        mkdirSync(dest);
        const r = extract("good.tar", dest, noFilter, at);
        expect(r.rc).toBe(1);
        expect(r.err).toContain("extract-reject io_error");
        expect(readdirSync(dest)).toEqual([]);
      });
    }

    for (const pre of PRE) {
      test(`117-L2: الهدفُ يحوي مسبقاً ${pre} ⇒ رفضٌ قبلَ الكتابة ولا يُمَسُّ الموجود`, () => {
        const dest = join(dir, `pre-${tag}-${pre}`);
        mkdirSync(dest);
        writeFileSync(join(dest, pre), "keep");
        const r = extract("good.tar", dest, noFilter);
        expect(r.rc).toBe(1);
        expect(r.err).toContain("extract-reject dest_not_empty");
        expect(readdirSync(dest)).toEqual([pre]);
        expect(readFileSync(join(dest, pre), "utf8")).toBe("keep");
      });
    }
  });
}
