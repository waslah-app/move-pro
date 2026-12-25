/**
 * الغرض: إثباتُ أنَّ `.github/workflows/ci.yml` يُعلِنُ صلاحيّةَ القراءةِ صراحةً على المستوى الأعلى
 *   (ملاحظة المراجعة 108-I2، 2026-12-25)، فلا يعتمدُ على إعدادِ المستودع
 *   `default_workflow_permissions` (اليومَ `read`).
 * الحالة: اختبار فعلي — القرارُ النقيُّ يُستدعى على نصوصٍ مُصنَّعة، ثمَّ على الملفِّ الحقيقيّ.
 * ينتمي إلى: tests/unit
 * يُستخدم من: CI — `bun run test`.
 * يُتوقع أن يستخدمه لاحقاً: أيُّ سيرِ عملٍ لا يحتاجُ صلاحيّةَ كتابة.
 * ملاحظات مستقبلية: الفحصُ ساكنٌ (يقرأُ النصّ)؛ وظيفةٌ تحتاجُ كتابةً تُعلِنُها في كتلتِها بقرارٍ موثَّق.
 */

import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** المشكلاتُ في صلاحيّاتِ السيرِ على المستوى الأعلى؛ القائمةُ الفارغةُ تعني أنَّه سليم. */
function topLevelPermissionProblems(text: string): string[] {
  const lines = text.split("\n").filter((l) => !/^\s*#/.test(l));
  const start = lines.findIndex((l) => /^permissions:/.test(l));
  if (start === -1) return ["no top-level permissions block"];
  const block: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (!/^\s/.test(l) && l.trim() !== "") break;
    if (l.trim() !== "") block.push(l.trim());
  }
  const problems: string[] = [];
  if (!block.includes("contents: read")) problems.push("contents: read is missing");
  for (const l of block) if (/:\s*write\b/.test(l)) problems.push(`write permission: ${l}`);
  return problems;
}

const GOOD = `name: CI
on:
  pull_request:
permissions:
  contents: read

jobs:
  verify:
    runs-on: ubuntu-latest
`;

describe("ci.yml top-level permissions (108-I2)", () => {
  it("contents: read at the top level passes", () => {
    expect(topLevelPermissionProblems(GOOD)).toEqual([]);
  });

  it("no top-level block fails", () => {
    expect(
      topLevelPermissionProblems(GOOD.replace("permissions:\n  contents: read\n", "")),
    ).toEqual(["no top-level permissions block"]);
  });

  it("a commented-out block does not count", () => {
    expect(topLevelPermissionProblems(GOOD.replace("permissions:\n", "# permissions:\n"))).toEqual([
      "no top-level permissions block",
    ]);
  });

  it("a write permission fails", () => {
    expect(
      topLevelPermissionProblems(
        GOOD.replace("contents: read", "contents: read\n  pull-requests: write"),
      ),
    ).toEqual(["write permission: pull-requests: write"]);
  });

  it("the real ci.yml passes", () => {
    const text = readFileSync(join(import.meta.dir, "../..", ".github/workflows/ci.yml"), "utf8");
    expect(topLevelPermissionProblems(text)).toEqual([]);
  });
});
