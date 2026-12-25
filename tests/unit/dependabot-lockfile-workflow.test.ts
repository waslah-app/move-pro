/**
 * الغرض: إثباتُ أنَّ سيرَ مزامنةِ القفلِ (`dependabot-lockfile.yml` · ADR 0142)
 *   لا يُشغِّلُ سكربتاتِ دورةِ حياةِ الحزمِ ولا يحفظُ الرمزَ في `.git/config`
 *   (ملاحظة المراجعة SC-01، 2026-12-25). الخطوةُ الثانيةُ كانت
 *   `bun install --frozen-lockfile` بلا `--ignore-scripts` مع
 *   `persist-credentials: true` وصلاحيّةِ `contents: write`؛ فحزمةٌ مخترَقةٌ
 *   يجلبُها Dependabot كانت تستطيعُ قراءةَ الرمزِ والدفعَ.
 * الحالة: اختبار فعلي — القرارُ النقيُّ يُستدعى على نصوصٍ مُصنَّعةٍ لكلِّ قاعدةٍ،
 *   ثمَّ على الملفِّ الحقيقيِّ في آخرِ الوصف.
 * ينتمي إلى: tests/unit
 * يُستخدم من: CI — `bun run test`.
 * يُتوقع أن يستخدمه لاحقاً: أيُّ سيرِ عملٍ آخرَ يُثبِّتُ حزمًا ومعه رمزٌ بصلاحيّةِ كتابة.
 * ملاحظات مستقبلية: الفحصُ ساكنٌ (يقرأُ النصَّ)؛ لا يُثبتُ دورةَ Dependabot الكاملةَ،
 *   وهي ما زالت غيرَ مقيسةٍ (ADR 0142 §٦).
 */

import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const WORKFLOW = ".github/workflows/dependabot-lockfile.yml";

/** المشكلاتُ في نصِّ السير؛ القائمةُ الفارغةُ تعني أنَّه سليم. */
function lockfileWorkflowProblems(text: string): string[] {
  const problems: string[] = [];
  const lines = text.split("\n").filter((l) => !/^\s*#/.test(l));
  const installs = lines.filter((l) => /\bbun\s+(install|i)\b/.test(l));
  if (installs.length === 0) problems.push("no bun install found");
  for (const l of installs)
    if (!/--ignore-scripts\b/.test(l))
      problems.push(`bun install without --ignore-scripts: ${l.trim()}`);
  const persist = lines.filter((l) => /^\s*persist-credentials:/.test(l));
  if (persist.length === 0) problems.push("persist-credentials is not set (defaults to true)");
  for (const l of persist)
    if (!/persist-credentials:\s*false\s*$/.test(l))
      problems.push(`persist-credentials is not false: ${l.trim()}`);
  // `github.ref_name` may appear only as a `with: ref:` or an `env:` value, never expanded inside a script.
  for (const l of lines)
    if (
      /\$\{\{\s*github\.ref_name/.test(l) &&
      !/^\s*(ref|BRANCH):\s*\$\{\{\s*github\.ref_name\s*\}\}\s*$/.test(l)
    )
      problems.push(`github.ref_name expanded inside run: ${l.trim()}`);
  // 108-I1: the token goes in a one-command header, never inside the push URL.
  for (const l of lines)
    if (/x-access-token:\$\{?GH_TOKEN\}?@/.test(l))
      problems.push(`token inside the push URL: ${l.trim()}`);
  return problems;
}

const GOOD = `
    steps:
      - uses: actions/checkout@x
        with:
          ref: \${{ github.ref_name }}
          persist-credentials: false
      - run: bun install --ignore-scripts
      - run: bun install --frozen-lockfile --ignore-scripts
      - env:
          BRANCH: \${{ github.ref_name }}
        run: |
          git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOKEN" | base64 -w0)" push origin "HEAD:\${BRANCH}"
`;

describe("dependabot-lockfile.yml (SC-01)", () => {
  it("a workflow with every install scripted-off and no persisted token passes", () => {
    expect(lockfileWorkflowProblems(GOOD)).toEqual([]);
  });

  it("a bun install without --ignore-scripts fails", () => {
    const bad = GOOD.replace(
      "bun install --frozen-lockfile --ignore-scripts",
      "bun install --frozen-lockfile",
    );
    expect(lockfileWorkflowProblems(bad)).toEqual([
      "bun install without --ignore-scripts: - run: bun install --frozen-lockfile",
    ]);
  });

  it("persist-credentials: true, or left unset, fails", () => {
    expect(
      lockfileWorkflowProblems(
        GOOD.replace("persist-credentials: false", "persist-credentials: true"),
      ),
    ).toEqual(["persist-credentials is not false: persist-credentials: true"]);
    expect(
      lockfileWorkflowProblems(GOOD.replace("          persist-credentials: false\n", "")),
    ).toEqual(["persist-credentials is not set (defaults to true)"]);
  });

  it("github.ref_name expanded directly inside run fails", () => {
    const bad = GOOD.replace(`"HEAD:\${BRANCH}"`, `"HEAD:\${{ github.ref_name }}"`);
    expect(lockfileWorkflowProblems(bad).length).toBe(1);
  });

  it("the token inside the push URL fails (108-I1)", () => {
    const bad = `${GOOD}          git push "https://x-access-token:\${GH_TOKEN}@github.com/x.git" "HEAD:\${BRANCH}"\n`;
    expect(lockfileWorkflowProblems(bad)).toEqual([
      `token inside the push URL: git push "https://x-access-token:\${GH_TOKEN}@github.com/x.git" "HEAD:\${BRANCH}"`,
    ]);
  });

  it("a commented-out install does not count", () => {
    const withComment = GOOD.replace(
      "      - run: bun install --ignore-scripts\n",
      "      # bun install\n      - run: bun install --ignore-scripts\n",
    );
    expect(lockfileWorkflowProblems(withComment)).toEqual([]);
  });

  it("the real workflow passes", () => {
    const text = readFileSync(join(import.meta.dir, "../..", WORKFLOW), "utf8");
    expect(lockfileWorkflowProblems(text)).toEqual([]);
  });
});
