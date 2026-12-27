/**
 * الغرض: XPIN-02 — حارسُ تقادُمِ تثبيتِ CORE تنبيهيٌّ فقط (قرارُ المالكِ 2026-12-26):
 *   يخرجُ دائمًا بـ0 ويُسمّي الحالة. يُشغِّلُ اختبارَ الحالاتِ القديمةِ والجديدةِ والناقصةِ على CORE صناعيّ.
 * ينتمي إلى: tests/unit
 */
import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

test("XPIN-02 warn-only guard: old / new / missing cases (15)", () => {
  const r = spawnSync("bash", ["scripts/ci/test-core-pin-freshness-warn.sh"], { encoding: "utf8" });
  expect(r.stdout).toContain("TOTAL pass=15 fail=0");
  expect(r.status).toBe(0);
});

test("XPIN-02 workflow stays warning-only (not fail-closed)", () => {
  const wf = readFileSync(".github/workflows/core-pin-freshness-warn.yml", "utf8");
  expect(wf).toContain("continue-on-error: true");
  const sh = readFileSync("scripts/ci/core-pin-freshness-warn.sh", "utf8");
  expect(sh).not.toMatch(/\bexit [1-9]/);
});
