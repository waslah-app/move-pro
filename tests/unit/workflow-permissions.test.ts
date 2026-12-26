/**
 * الغرض: كلُّ سيرِ عملٍ في `.github/workflows/` يُعلِنُ صلاحيّاتِ `GITHUB_TOKEN` صراحةً —
 *   على مستوى السيرِ أو على كلِّ وظيفةٍ فيه — فلا يرثُ الافتراضيَّ الواسعَ
 *   (CodeQL `actions/missing-workflow-permissions`، التنبيهان #1 و#2).
 * الحالة: اختبار فعلي — يقرأ السيرَ الحقيقيّةَ، ويُثبِتُ سقوطَ الفاحصِ على سيرٍ مُصنَّعٍ بلا صلاحيّات.
 * ينتمي إلى: tests/unit
 */

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const WORKFLOWS = join(import.meta.dir, "../../.github/workflows");

type Workflow = { permissions?: unknown; jobs?: Record<string, { permissions?: unknown }> };

/** يُعيدُ أسماءَ الوظائفِ التي ترثُ صلاحيّاتٍ افتراضيّةً (فارغٌ = سليم). */
export function jobsWithoutPermissions(source: string): string[] {
  const wf = Bun.YAML.parse(source) as Workflow;
  if (wf.permissions !== undefined && wf.permissions !== null) return [];
  return Object.entries(wf.jobs ?? {})
    .filter(([, job]) => job?.permissions === undefined || job?.permissions === null)
    .map(([name]) => name);
}

const files = readdirSync(WORKFLOWS).filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"));

describe("صلاحيّاتُ سيرِ العملِ صريحةٌ", () => {
  test("الدليلُ غيرُ فارغٍ ويضمُّ السيرَين المُصلَحَين", () => {
    expect(files).toContain("db-rtt-diagnostic.yml");
    expect(files).toContain("production-readiness.yml");
  });

  for (const file of files) {
    test(file, () => {
      expect(jobsWithoutPermissions(readFileSync(join(WORKFLOWS, file), "utf8"))).toEqual([]);
    });
  }

  test("السيرُ المُصلَحان يقرآن الشيفرةَ فقط", () => {
    for (const file of ["db-rtt-diagnostic.yml", "production-readiness.yml"]) {
      const wf = Bun.YAML.parse(readFileSync(join(WORKFLOWS, file), "utf8")) as Workflow;
      expect(wf.permissions).toEqual({ contents: "read" });
    }
  });

  test("الفاحصُ يسقطُ على سيرٍ بلا صلاحيّات", () => {
    const bad = "on: workflow_dispatch\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps: []\n";
    expect(jobsWithoutPermissions(bad)).toEqual(["a"]);
    const partial =
      "on: push\njobs:\n  a:\n    permissions: {}\n    runs-on: x\n  b:\n    runs-on: x\n";
    expect(jobsWithoutPermissions(partial)).toEqual(["b"]);
    const top = "on: push\npermissions:\n  contents: read\njobs:\n  a:\n    runs-on: x\n";
    expect(jobsWithoutPermissions(top)).toEqual([]);
  });
});
