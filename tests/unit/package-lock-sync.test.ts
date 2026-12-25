/**
 * الغرض: إثباتُ أنَّ `package-lock.json` يسجّلُ نطاقاتِ كلِّ `package.json` كما هي
 *   (ملاحظة المراجعة LOCK-01، 2026-12-26)، وهو شرطُ `npm ci`. تنبيهاتُ Dependabot تقرأُ هذا القفل.
 *   منذ move-pro #65 كان القفلُ يحملُ `preact-render-to-string` 6.8.3 والمطلوبُ 6.8.4.
 * الحالة: اختبار فعلي — القرارُ النقيُّ يُستدعى على أقفالٍ مُصنَّعة، ثمَّ على الملفّاتِ الحقيقيّة.
 * ينتمي إلى: tests/unit
 * يُستخدم من: CI — `bun run test`.
 * يُتوقع أن يستخدمه لاحقاً: أيُّ مساحةِ عملٍ جديدةٍ تحت `apps/*` أو `packages/*`.
 * ملاحظات مستقبلية: لا يقارنُ إصداراتِ npm بإصداراتِ bun. في 2026-12-26 يحلُّ npm خمسَ اعتمادياتٍ مباشرةٍ
 *   (grammy وreact وreact-dom و@types/react و@types/react-dom) إلى إصداراتٍ أحدثَ من `bun.lock` داخلَ النطاقِ نفسِه؛
 *   مواءمتُها قرارٌ لاحق (docs/governance/DEPENDENCY_POLICY.md §١١).
 */

import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

type Deps = Record<string, string>;
type Manifest = { dependencies?: Deps; devDependencies?: Deps; optionalDependencies?: Deps };
type NpmLock = { packages: Record<string, Manifest & { version?: string }> };

const FIELDS = ["dependencies", "devDependencies", "optionalDependencies"] as const;

/** المشكلاتُ بين ملفّاتِ البيان والقفلين؛ القائمةُ الفارغةُ تعني التزامن. */
function lockSyncProblems(workspaces: Record<string, Manifest>, npm: NpmLock): string[] {
  const problems: string[] = [];
  for (const [ws, manifest] of Object.entries(workspaces)) {
    const entry = npm.packages[ws];
    if (!entry) {
      problems.push(`${ws || "(root)"}: missing from package-lock.json`);
      continue;
    }
    for (const field of FIELDS) {
      const want = manifest[field] ?? {};
      const have = entry[field] ?? {};
      for (const name of new Set([...Object.keys(want), ...Object.keys(have)])) {
        if (want[name] !== have[name]) {
          problems.push(
            `${ws || "(root)"} ${field}.${name}: package.json ${want[name]} vs package-lock.json ${have[name]}`,
          );
        }
      }
    }
  }
  return problems;
}

const WS: Record<string, Manifest> = {
  "": { dependencies: { hono: "^4.13.26" } },
  "apps/miniapp": { devDependencies: { "preact-render-to-string": "6.8.4" } },
};
const NPM: NpmLock = {
  packages: {
    "": { dependencies: { hono: "^4.13.26" } },
    "apps/miniapp": { devDependencies: { "preact-render-to-string": "6.8.4" } },
    "node_modules/hono": { version: "4.13.28" },
    "node_modules/preact-render-to-string": { version: "6.8.4" },
  },
};
describe("package-lock.json is in sync (LOCK-01)", () => {
  it("matching manifests and locks pass", () => {
    expect(lockSyncProblems(WS, NPM)).toEqual([]);
  });

  it("a spec in package.json that the npm lock does not record fails (the #65 drift)", () => {
    const stale = structuredClone(NPM);
    stale.packages["apps/miniapp"] = { devDependencies: { "preact-render-to-string": "6.8.3" } };
    expect(lockSyncProblems(WS, stale)).toEqual([
      "apps/miniapp devDependencies.preact-render-to-string: package.json 6.8.4 vs package-lock.json 6.8.3",
    ]);
  });

  it("a workspace missing from package-lock.json fails", () => {
    const missing = structuredClone(NPM);
    delete missing.packages["apps/miniapp"];
    expect(lockSyncProblems(WS, missing)).toEqual(["apps/miniapp: missing from package-lock.json"]);
  });

  it("a dependency in the lock that package.json no longer lists fails", () => {
    const extra = structuredClone(NPM);
    extra.packages[""] = { dependencies: { hono: "^4.13.26", left: "^1.0.0" } };
    expect(lockSyncProblems(WS, extra)).toEqual([
      "(root) dependencies.left: package.json undefined vs package-lock.json ^1.0.0",
    ]);
  });

  it("the real package.json files and package-lock.json are in sync", () => {
    const root = join(import.meta.dir, "../..");
    const read = (p: string) => readFileSync(join(root, p), "utf8");
    const workspaces: Record<string, Manifest> = { "": JSON.parse(read("package.json")) };
    for (const dir of ["apps", "packages"])
      for (const name of readdirSync(join(root, dir))) {
        const p = `${dir}/${name}/package.json`;
        if (existsSync(join(root, p))) workspaces[`${dir}/${name}`] = JSON.parse(read(p));
      }
    expect(lockSyncProblems(workspaces, JSON.parse(read("package-lock.json")))).toEqual([]);
  });
});
